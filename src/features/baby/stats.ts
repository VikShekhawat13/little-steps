import { addDays, dayOf, daysBetween, parseISODate } from '@/lib/dates';
import { ACTIVITY, groupOf, type ActivityMethod, type Group, type SleepMethod } from './labels';
import type { BabyLog } from './repo';

/** Baby-log maths. It counts and adds up what was logged. It never says what is normal, high or low. */
export type StatRow = Pick<BabyLog, 'kind' | 'at' | 'ended_at' | 'method'>;
type Row = StatRow;

/** Pumping isn't a feed, and neither is a sip of water. They are kept, but not counted as feeds. */
export const isFeed = (x: Pick<BabyLog, 'kind' | 'method'>) => x.kind === 'feed' && x.method !== 'pump' && x.method !== 'water';

/** What the parent chose, or a nap when it began between 6 am and 7 pm. Can be changed on every entry. */
export function sleepType(x: Pick<BabyLog, 'at' | 'method'>): SleepMethod {
  if (x.method === 'nap' || x.method === 'night') return x.method;
  const h = new Date(x.at).getHours();
  return h >= 6 && h < 19 ? 'nap' : 'night';
}
const isPlay = (x: Row) => x.kind === 'activity' && groupOf(x) === 'play';

const startOf = (day: string) => parseISODate(day).getTime();

/** Counts for one local day. Sleep is the time that fell inside that day. Describes, never interprets. */
export function daySummary(logs: Row[], day: string, now: number) {
  const start = startOf(day);
  const end = startOf(addDays(day, 1));
  const inDay = (x: Row) => Date.parse(x.at) >= start && Date.parse(x.at) < end;
  let sleepMs = 0;
  let playMs = 0;
  for (const x of logs) {
    const play = isPlay(x) && x.ended_at;
    if (x.kind !== 'sleep' && !play) continue;
    const from = Math.max(start, Date.parse(x.at));
    const to = Math.min(end, x.ended_at ? Date.parse(x.ended_at) : now);
    if (to <= from) continue;
    if (play) playMs += to - from;
    else sleepMs += to - from;
  }
  return {
    feeds: logs.filter((x) => isFeed(x) && inDay(x)).length,
    nappies: logs.filter((x) => x.kind === 'nappy' && inDay(x)).length,
    medicines: logs.filter((x) => x.kind === 'medicine' && inDay(x)).length,
    naps: logs.filter((x) => x.kind === 'sleep' && sleepType(x) === 'nap' && inDay(x)).length,
    sleepMs,
    playMs,
  };
}

/** Coloured pieces of one day, midnight to midnight, as parts of its width (0 to 1). Long ones first, so short ones stay visible. */
export type StripPart = { group: Group; from: number; width: number };
export function dayStrip(logs: Row[], otherHealth: string[], day: string, now: number): StripPart[] {
  const start = startOf(day);
  const length = startOf(addDays(day, 1)) - start;
  const parts: StripPart[] = [];
  const add = (group: Group, at: number, end: number) => {
    const from = Math.max(0, (at - start) / length);
    const to = Math.min(1, (end - start) / length);
    if (from >= 1 || to < 0 || at + 1 > now) return;
    if (at < start && end <= start) return;
    const width = Math.max(MIN_PART, to - from);
    parts.push({ group, from: Math.min(from, 1 - width), width });
  };
  for (const x of logs) {
    const at = Date.parse(x.at);
    add(groupOf(x), at, x.ended_at ? Date.parse(x.ended_at) : x.kind === 'sleep' ? now : at);
  }
  for (const at of otherHealth) add('health', Date.parse(at), Date.parse(at));
  return parts.sort((a, b) => b.width - a.width);
}
/** A moment without a length still has to be seen: about 12 minutes wide. */
const MIN_PART = 0.0085;

/** Time spent on each activity on the days `from`..`to`, longest first. */
export function activityTotals(logs: (Row & Pick<BabyLog, 'name'>)[], from: string, to: string): { label: string; emoji: string; ms: number; times: number }[] {
  const totals = new Map<string, { label: string; emoji: string; ms: number; times: number }>();
  for (const x of logs) {
    if (x.kind !== 'activity' || dayOf(x.at) < from || dayOf(x.at) > to) continue;
    const known = ACTIVITY[x.method as ActivityMethod] ?? ACTIVITY.own;
    const label = x.method === 'own' ? (x.name ?? known.label) : known.label;
    const sum = totals.get(label) ?? { label, emoji: known.emoji, ms: 0, times: 0 };
    sum.times += 1;
    if (x.ended_at) sum.ms += Date.parse(x.ended_at) - Date.parse(x.at);
    totals.set(label, sum);
  }
  return [...totals.values()].sort((a, b) => b.ms - a.ms || b.times - a.times);
}

export type DayStats = ReturnType<typeof daySummary> & { day: string; wet: number; dirty: number; logged: boolean };
export type PeriodStats = {
  days: DayStats[];
  /** Days with at least one entry. A day without any is a gap in the notes, not a zero. */
  daysLogged: number;
  entries: number;
  feeds: number;
  nappies: number;
  sleepMs: number;
  nightFeeds: number;
  longestSleep: { ms: number; at: string } | null;
};

/** 10 pm to 6 am. */
export const isNight = (at: string) => {
  const h = new Date(at).getHours();
  return h >= 22 || h < 6;
};

/** Adds up the days `from`..`to` (both included), leaving out days that haven't started yet. */
export function periodStats(logs: StatRow[], from: string, to: string, now: number): PeriodStats {
  const last = dayOf(new Date(now).toISOString()) < to ? dayOf(new Date(now).toISOString()) : to;
  const days: DayStats[] = [];
  for (let day = from; day <= last; day = addDays(day, 1)) {
    const nappies = logs.filter((x) => x.kind === 'nappy' && dayOf(x.at) === day);
    const sum = daySummary(logs, day, now);
    days.push({
      ...sum,
      day,
      wet: nappies.filter((x) => x.method === 'wet' || x.method === 'both').length,
      dirty: nappies.filter((x) => x.method === 'dirty' || x.method === 'both').length,
      // A sleep that only ran past midnight doesn't make the next day a logged one.
      logged: logs.some((x) => dayOf(x.at) === day),
    });
  }
  const inside = logs.filter((x) => dayOf(x.at) >= from && dayOf(x.at) <= last);
  let longestSleep: PeriodStats['longestSleep'] = null;
  for (const x of inside) {
    if (x.kind !== 'sleep' || !x.ended_at) continue;
    const ms = Date.parse(x.ended_at) - Date.parse(x.at);
    if (ms > 0 && ms > (longestSleep?.ms ?? 0)) longestSleep = { ms, at: x.at };
  }
  const add = (pick: (d: DayStats) => number) => days.reduce((n, d) => n + pick(d), 0);
  return {
    days,
    daysLogged: days.filter((d) => d.logged).length,
    entries: inside.length,
    feeds: add((d) => d.feeds),
    nappies: add((d) => d.nappies),
    sleepMs: add((d) => d.sleepMs),
    nightFeeds: inside.filter((x) => isFeed(x) && isNight(x.at)).length,
    longestSleep,
  };
}

/** How often each choice was logged, most often first: [["Yellow", 5], ["Green", 1]]. */
export function tally(values: (string | null)[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

/** Week 1 is the day of birth and the six days after it. */
export const weekNumber = (birthDate: string, day: string) => Math.max(1, Math.floor(daysBetween(birthDate, day) / 7) + 1);
export const weekRange = (birthDate: string, week: number) => ({ from: addDays(birthDate, (week - 1) * 7), to: addDays(birthDate, week * 7 - 1) });
