import { addDays, dayOf, formatDate, formatTime, parseISODate, toISODate } from '@/lib/dates';

import { GENTLE, MAX_GENTLE_A_DAY, type CategoryId, type NoteKind } from './kinds';

/**
 * Works out the new notifications. Pure: tested in __tests__/plan.test.ts.
 * The words follow the rules in ./kinds.ts: nothing on a lock screen says who, what or which.
 */

export type Note = {
  at: Date;
  kind: NoteKind;
  title: string;
  body: string;
  /** The screen a tap opens. */
  url?: string;
  category?: CategoryId;
  /** What the buttons act on, such as a visit id. */
  data?: Record<string, unknown>;
};

export type Quiet = { quietFrom: number; quietTo: number };

const HOUR = 3_600_000;
export const isQuiet = (d: Date, q: Quiet) => d.getHours() >= q.quietFrom || d.getHours() < q.quietTo;

/** The end of the quiet hours that `d` falls in. */
export function quietEnd(d: Date, q: Quiet): Date {
  const end = new Date(d);
  end.setHours(q.quietTo, 0, 0, 0);
  if (end <= d) end.setDate(end.getDate() + 1);
  return end;
}

/** `day` at `minutes` after midnight, on this phone's clock. */
export function at(day: string, minutes: number): Date {
  const d = parseISODate(day);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
}

type Visit = { id: string; starts_at: string };

/** Three days before a visit and the evening before, at 7 pm: anything to ask? */
export function planVisitAsk(visits: Visit[], now: Date): Note[] {
  const out: Note[] = [];
  for (const v of visits) {
    const start = new Date(v.starts_at);
    if (start <= now) continue;
    const day = dayOf(v.starts_at);
    for (const before of [3, 1]) {
      const when = at(addDays(day, -before), 19 * 60);
      if (when <= now || when >= start) continue;
      out.push({
        at: when,
        kind: 'visit-ask',
        title: 'Anything to ask?',
        body: `A visit is coming up ${before === 1 ? 'tomorrow' : `on ${formatDate(day, { weekday: true })}`} at ${formatTime(v.starts_at)}. Note a question while you think of it.`,
        url: `/care/visit?id=${v.id}`,
        category: 'visitask',
        data: { visitId: v.id },
      });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 20);
}

/** Two hours after a visit starts: a note while it's fresh. Moves out of quiet hours. */
export function planVisitAfter(visits: Visit[], q: Quiet, now: Date): Note[] {
  return visits
    .map((v) => {
      const after = new Date(Date.parse(v.starts_at) + 2 * HOUR);
      return { v, when: isQuiet(after, q) ? quietEnd(after, q) : after };
    })
    .filter((x) => x.when > now)
    .sort((a, b) => a.when.getTime() - b.when.getTime())
    .slice(0, 10)
    .map(({ v, when }) => ({
      at: when,
      kind: 'visit-after' as const,
      title: 'How did the visit go?',
      body: 'Add a note while it’s fresh, if you like.',
      url: `/care/visit?id=${v.id}`,
      category: 'visitafter' as const,
      data: { visitId: v.id },
    }));
}

type Due = { id: string; date: string | null; status: string };

/** On the day something on the vaccines and tests list is due, at 6 pm: done? */
export function planDueToday(items: Due[], now: Date): Note[] {
  const days = new Map<string, string[]>();
  for (const i of items) if (i.status === 'planned' && i.date) days.set(i.date, [...(days.get(i.date) ?? []), i.id]);
  return [...days.entries()]
    .map(([day, ids]) => ({ when: at(day, 18 * 60), ids }))
    .filter((x) => x.when > now)
    .sort((a, b) => a.when.getTime() - b.when.getTime())
    .slice(0, 20)
    .map(({ when, ids }) => ({
      at: when,
      kind: 'due-today' as const,
      title: 'Due today',
      body: ids.length === 1 ? 'One thing on your vaccines and tests list is due today. Done?' : `${ids.length} things on your vaccines and tests list are due today. Done?`,
      url: '/calendar',
      category: 'duetoday' as const,
      data: { ids },
    }));
}

/** The next few evenings at the chosen time. */
function daily(minutes: number, now: Date, count: number): Date[] {
  const out: Date[] = [];
  for (let i = 0; out.length < count && i < count + 1; i++) {
    const when = at(addDays(toISODate(now), i), minutes);
    if (when > now) out.push(when);
  }
  return out;
}

/** The night diary: a line for your private mood journal. Three evenings ahead, so the ones left alone can be counted. */
export function planDiary(minutes: number | null, now: Date): Note[] {
  if (minutes == null) return [];
  return daily(minutes, now, 3).map((when) => ({
    at: when,
    kind: 'diary',
    title: 'How was today?',
    body: 'A line for your diary, only for you.',
    url: '/care/journal',
    category: 'diary',
  }));
}

/** A daily kick count at the chosen time, from week 28 until the due date. Not gentle: the parent chose it. */
export function planKicks(minutes: number | null, dueDate: string | null, now: Date): Note[] {
  if (minutes == null || !dueDate) return [];
  // Week N, as Today shows it, begins N full weeks after the period's first day.
  const from = addDays(dueDate, -280 + 28 * 7);
  return daily(minutes, now, 3)
    .filter((d) => toISODate(d) >= from && toISODate(d) <= dueDate)
    .map((when) => ({ at: when, kind: 'kicks', title: 'Time for a kick count', body: 'When you have a quiet moment.', url: '/kicks' }));
}

/** The next two of a monthly day (1–28), at `minutes`. */
function monthly(dayOfMonth: number, minutes: number, now: Date): Date[] {
  const out: Date[] = [];
  for (let m = 0; out.length < 2 && m < 3; m++) {
    const d = new Date(now.getFullYear(), now.getMonth() + m, Math.min(dayOfMonth, 28), Math.floor(minutes / 60), minutes % 60);
    if (d > now) out.push(d);
  }
  return out;
}

/** On the 1st of the month at 7 pm. */
export function planLetter(on: boolean, now: Date): Note[] {
  if (!on) return [];
  return monthly(1, 19 * 60, now).map((when) => ({
    at: when,
    kind: 'letter',
    title: 'A letter to your little one',
    body: 'A few words now, to read together one day.',
    url: '/care/letters',
    category: 'letter',
  }));
}

/** On the youngest baby's day of the month, at 6 pm. */
export function planFirsts(on: boolean, baby: { id: string; birth_date: string } | null, now: Date): Note[] {
  if (!on || !baby) return [];
  const day = Number(baby.birth_date.slice(8, 10));
  return monthly(day, 18 * 60, now)
    .filter((d) => toISODate(d) > baby.birth_date)
    .map((when) => ({
      at: when,
      kind: 'firsts',
      title: 'Anything new this month?',
      body: 'A first smile, a first roll, a first anything.',
      url: '/care/firsts',
      category: 'firsts',
      data: { childId: baby.id },
    }));
}

/** On the 1st at 11 am, only while nothing is backed up. */
export function planBackup(on: boolean, now: Date): Note[] {
  if (!on) return [];
  return monthly(1, 11 * 60, now).map((when) => ({
    at: when,
    kind: 'backup',
    title: 'Time for a copy',
    body: 'Export your data now and then, to keep a copy somewhere safe.',
    url: '/settings',
  }));
}

/** Two days before the Family trial ends, at 11 am. Never in the first two weeks after the birth. */
export function planTrialEnd(until: string | null, calm: (on: Date) => boolean, now: Date): Note[] {
  if (!until) return [];
  const when = at(toISODate(new Date(Date.parse(until) - 2 * 86_400_000)), 11 * 60);
  if (when <= now || calm(when)) return [];
  return [
    {
      at: when,
      kind: 'trial',
      title: 'Your Family trial ends in 2 days',
      body: 'Keep it, or carry on with Free. Nothing you wrote goes away.',
      url: '/settings/plan',
    },
  ];
}

/** At the start of weeks 32 and 36, at 11 am, while the hospital bag list isn't finished. */
export function planBag(dueDate: string | null, bagOpen: boolean, now: Date): Note[] {
  if (!dueDate || !bagOpen) return [];
  return [32, 36]
    .map((week) => at(addDays(dueDate, -280 + week * 7), 11 * 60))
    .filter((when) => when > now)
    .map((when) => ({
      at: when,
      kind: 'bag',
      title: 'Hospital bag',
      body: 'A good week to look at the bag list.',
      url: '/calendar?tab=lists',
      category: 'later',
    }));
}

/** A sleep timer still running after 4 hours. Never in quiet hours: a long night sleep is a good thing. */
export function planSleepLong(running: { id: string; at: string }[], q: Quiet, now: Date): Note[] {
  return running
    .map((s) => ({ s, when: new Date(Date.parse(s.at) + 4 * HOUR) }))
    .filter((x) => x.when > now && !isQuiet(x.when, q))
    .map(({ s, when }) => ({
      at: when,
      kind: 'sleep-long',
      title: 'Still asleep?',
      body: 'The sleep timer is still running.',
      url: '/kicks',
      category: 'sleeplong',
      data: { logId: s.id },
    }));
}

/** Gentle notes never come in quiet hours, and at most three a day. The rest stay as they are. */
export function limitGentle(notes: Note[], q: Quiet): Note[] {
  const sorted = [...notes].sort((a, b) => a.at.getTime() - b.at.getTime());
  const perDay = new Map<string, number>();
  return sorted.filter((n) => {
    if (!GENTLE.has(n.kind)) return true;
    if (isQuiet(n.at, q)) return false;
    const day = toISODate(n.at);
    const count = perDay.get(day) ?? 0;
    if (count >= MAX_GENTLE_A_DAY) return false;
    perDay.set(day, count + 1);
    return true;
  });
}

/** Night diary notes that came and were left alone since the last answer. Three in a row pause it. */
export function diaryIgnored(sent: string[], answeredAt: string | null, now: Date): number {
  const since = answeredAt ? Date.parse(answeredAt) : 0;
  return sent.filter((s) => Date.parse(s) <= now.getTime() && Date.parse(s) > since).length;
}
export const DIARY_PAUSE_AFTER = 3;
