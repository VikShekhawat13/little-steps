/**
 * "Journey so far": the pregnancy and the time with baby as one story, in chapters. Pure, so it can be tested. Rules:
 * - it repeats what was noted; never a target, a score, or a judgement of one time against another
 * - a time without notes is a gap in the notes, never a zero
 * - moods are counted by name, never averaged; the words of the journal and of letters are never shown here
 */
import { isFeed } from '@/features/baby/stats';
import { monthNumber, monthRange } from '@/features/highlights/highlights';
import { PREGNANCY_DAYS, pregnancyProgress } from '@/features/household/pregnancy';
import type { MeKind } from '@/features/me/kinds';
import { moodCounts, moodDays, type Entry } from '@/features/me/stats';
import type { BabyLog } from '@/features/baby/repo';
import { addAge, addDays, dayOf, daysBetween, parseISODate } from '@/lib/dates';

export type Baby = { id: string; nickname: string; birth_date: string };
export type MomentKind = 'kick' | 'contraction' | 'visit' | 'letter' | 'first' | 'growth';
export type Moment = { id: string; kind: MomentKind; /** The row it opens, or the baby for a measurement. */ ref: string; day: string; emoji: string; title: string };
export type JourneyLog = Pick<BabyLog, 'kind' | 'method' | 'at' | 'ended_at'>;
export type JourneyData = {
  kicks: string[];
  contractions: string[];
  /** Everything with a day of its own: visits, letters, firsts, measurements. Any order. */
  dated: Moment[];
  logs: JourneyLog[];
  mine: Entry[];
};

export type Mine = {
  moods: { mood: number; days: number }[];
  weight: { first: number; last: number; entries: number } | null;
  activity: { total: number; days: number } | null;
  /** The average of the days with a note. */
  sleep: { average: number; days: number } | null;
  water: { average: number; days: number } | null;
};
export type Chapter = {
  key: string;
  part: 'expecting' | 'baby';
  title: string;
  from: string;
  to: string;
  current: boolean;
  moments: Moment[];
  kicks: number;
  contractions: number;
  feeds: number;
  nappies: number;
  sleepMs: number;
  mine: Mine;
  /** Nothing at all was noted in this time. */
  empty: boolean;
};

/** Twins can have two birth dates. A brother or sister from another year is another journey. */
export const bornTogether = <T extends Baby>(children: T[]): T[] =>
  children.filter((b) => Math.abs(daysBetween(b.birth_date, children[0].birth_date)) <= 2).sort((a, b) => a.birth_date.localeCompare(b.birth_date));

/** The pregnancy this baby belongs to, by its dates: an older child may have been added to the same one. */
export const pregnancyOf = <T extends { due_date: string }>(pregnancies: T[], birth: string): T | null =>
  pregnancies.find((p) => daysBetween(birth, p.due_date) >= -35 && daysBetween(birth, p.due_date) <= 140) ?? null;

type Range = Pick<Chapter, 'key' | 'part' | 'title' | 'from' | 'to'>;

/** Trimesters, then baby's first twelve months, then whole years. */
export function ranges(dueDate: string | null, birth: string, today: string): Range[] {
  const out: Range[] = [];
  if (dueDate) {
    const start = addDays(dueDate, -PREGNANCY_DAYS);
    const cuts = [0, 14, 28].map((w) => addDays(start, w * 7));
    ['First trimester', 'Second trimester', 'Third trimester'].forEach((title, i) => {
      const end = addDays(birth, -1);
      const to = i < 2 && addDays(cuts[i + 1], -1) < end ? addDays(cuts[i + 1], -1) : end;
      if (cuts[i] <= to) out.push({ key: `t${i + 1}`, part: 'expecting', title, from: cuts[i], to });
    });
  }
  const months = Math.min(12, monthNumber(birth, today));
  for (let m = 1; m <= months; m += 1) out.push({ key: `m${m}`, part: 'baby', title: `Month ${m}`, ...monthRange(birth, m) });
  for (let y = 2; addAge(birth, `P${y - 1}Y`) <= today; y += 1) {
    out.push({ key: `y${y}`, part: 'baby', title: `Year ${y}`, from: addAge(birth, `P${y - 1}Y`), to: addDays(addAge(birth, `P${y}Y`), -1) });
  }
  return out;
}

/** One number for each day with a note: the total, or for weight the last one typed. */
export function valuesByDay(kind: MeKind, entries: Entry[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of [...entries].sort((a, b) => a.at.localeCompare(b.at))) {
    if (e.kind !== kind || e.value == null) continue;
    const d = dayOf(e.at);
    out.set(d, kind === 'weight' ? e.value : (out.get(d) ?? 0) + e.value);
  }
  return out;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function mineIn(entries: Entry[]): Mine {
  const values = (k: MeKind) => [...valuesByDay(k, entries).values()];
  const average = (k: MeKind) => {
    const v = values(k);
    return v.length ? { average: sum(v) / v.length, days: v.length } : null;
  };
  const weight = values('weight');
  const activity = values('activity');
  return {
    moods: moodsOf(entries),
    weight: weight.length ? { first: weight[0], last: weight[weight.length - 1], entries: weight.length } : null,
    activity: activity.length ? { total: sum(activity), days: activity.length } : null,
    sleep: average('sleep'),
    water: average('water'),
  };
}

export function moodsOf(entries: Entry[]) {
  const moods = entries.filter((e) => e.kind === 'mood');
  return moodCounts(moodDays(moods, [...new Set(moods.map((e) => dayOf(e.at)))]));
}

const hasMine = (m: Mine) => !!(m.moods.length || m.weight || m.activity || m.sleep || m.water);

/** The whole story, oldest first. It starts with the first chapter that has a note, because many start using the app later. */
export function buildJourney(x: JourneyData, dueDate: string | null, birth: string, today: string): Chapter[] {
  const all = ranges(dueDate, birth, today);
  const kicks = x.kicks.map(dayOf);
  const contractions = x.contractions.map(dayOf);
  const logs = x.logs.map((l) => ({ ...l, day: dayOf(l.at) }));
  const mine = x.mine.map((e) => ({ e, day: dayOf(e.at) }));
  const firstOf = (kind: 'kick' | 'contraction', days: string[], emoji: string, title: string): Moment[] => {
    const day = [...days].sort()[0];
    return day ? [{ id: kind, kind, ref: kind, day, emoji, title }] : [];
  };
  const started = all[0].from;
  const before = (d: string) => d >= started && d <= birth;
  const moments = [
    ...firstOf('kick', kicks.filter(before), '👣', 'The first kick you noted'),
    ...firstOf('contraction', contractions.filter(before), '⏱️', 'The first contraction you timed'),
    ...x.dated,
  ].sort((a, b) => a.day.localeCompare(b.day));
  const lastExpecting = all.filter((r) => r.part === 'expecting').pop()?.key;

  const chapters = all.map((r): Chapter => {
    const within = (d: string) => d >= r.from && d <= r.to && d <= today;
    // Kicks and contractions on the day of birth still belong to the pregnancy.
    const pregnant = (d: string) => r.part === 'expecting' && (within(d) || (r.key === lastExpecting && d === birth));
    const of = logs.filter((l) => r.part === 'baby' && within(l.day));
    const c = {
      ...r,
      current: today >= r.from && today <= r.to,
      moments: moments.filter((m) => (m.kind === 'kick' || m.kind === 'contraction' ? pregnant(m.day) : within(m.day))),
      kicks: kicks.filter(pregnant).length,
      contractions: contractions.filter(pregnant).length,
      feeds: of.filter(isFeed).length,
      nappies: of.filter((l) => l.kind === 'nappy').length,
      sleepMs: sum(of.filter((l) => l.kind === 'sleep' && l.ended_at).map((l) => Math.max(0, Date.parse(l.ended_at!) - Date.parse(l.at)))),
      mine: mineIn(mine.filter((m) => within(m.day)).map((m) => m.e)),
    };
    return { ...c, empty: !(c.moments.length || c.kicks || c.contractions || of.length || hasMine(c.mine)) };
  });
  const first = chapters.findIndex((c) => !c.empty || c.part === 'baby');
  return chapters.slice(first);
}

/** The pregnancy in a few numbers, for the parent's own tab. */
export function pregnancyInsights(x: Pick<JourneyData, 'kicks' | 'dated'>, dueDate: string, birth: string) {
  const start = addDays(dueDate, -PREGNANCY_DAYS);
  const kicks = x.kicks.filter((t) => dayOf(t) >= start && dayOf(t) <= birth);
  const dated = (kind: MomentKind) => x.dated.filter((m) => m.kind === kind && m.day >= start && m.day < birth).length;
  return { weeks: pregnancyProgress(dueDate, birth).weeks, kicks: kicks.length, visits: dated('visit'), letters: dated('letter'), busiest: busiestHours(kicks) };
}

const SLOT = 3;
const ENOUGH = 20;
/** The three hours in which most movements were noted, when there are enough and one slot leads. */
export function busiestHours(times: string[]): { from: number; to: number } | null {
  if (times.length < ENOUGH) return null;
  const n = new Array<number>(24 / SLOT).fill(0);
  for (const t of times) n[Math.floor(new Date(t).getHours() / SLOT)] += 1;
  const top = Math.max(...n);
  if (n.filter((v) => v === top).length > 1) return null;
  const i = n.indexOf(top);
  return { from: i * SLOT, to: (i + 1) * SLOT };
}

const MAX_BARS = 10;
export type JourneyBar = { key: string; name: string; value: number | null; birth: boolean };
/** One parent's numbers from the first note to today, month by month, right across the birth. Long journeys get wider steps. */
export function journeyBars(kind: MeKind, entries: Entry[], birth: string, today: string): JourneyBar[] {
  const days = valuesByDay(kind, entries);
  const first = [...days.keys()].sort()[0];
  if (!first) return [];
  const index = (d: string) => parseISODate(d).getFullYear() * 12 + parseISODate(d).getMonth();
  const from = index(first);
  const months = index(today) - from + 1;
  const step = Math.max(1, Math.ceil(months / MAX_BARS));
  const groups = Array.from({ length: Math.ceil(months / step) }, () => [] as number[]);
  for (const [d, v] of days) groups[Math.floor((index(d) - from) / step)]?.push(v);
  return groups.map((g, i) => {
    const at = from + i * step;
    return {
      key: `${at}`,
      name: new Date(Math.floor(at / 12), at % 12, 1).toLocaleDateString('en-IN', { month: 'short' }),
      value: g.length ? sum(g) / g.length : null,
      birth: index(birth) >= at && index(birth) < at + step,
    };
  });
}
