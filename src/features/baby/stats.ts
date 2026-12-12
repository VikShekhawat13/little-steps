import { addDays, dayOf, daysBetween, parseISODate } from '@/lib/dates';
import type { BabyLog } from './repo';

/** Baby-log maths. It counts and adds up what was logged. It never says what is normal, high or low. */
type Row = Pick<BabyLog, 'kind' | 'at' | 'ended_at'>;
export type StatRow = Row & Pick<BabyLog, 'method'>;

const startOf = (day: string) => parseISODate(day).getTime();

/** Counts for one local day. Sleep is the time that fell inside that day. Describes, never interprets. */
export function daySummary(logs: Row[], day: string, now: number) {
  const start = startOf(day);
  const end = startOf(addDays(day, 1));
  const inDay = (x: Row) => Date.parse(x.at) >= start && Date.parse(x.at) < end;
  let sleepMs = 0;
  for (const x of logs) {
    if (x.kind !== 'sleep') continue;
    const from = Math.max(start, Date.parse(x.at));
    const to = Math.min(end, x.ended_at ? Date.parse(x.ended_at) : now);
    if (to > from) sleepMs += to - from;
  }
  return {
    feeds: logs.filter((x) => x.kind === 'feed' && inDay(x)).length,
    nappies: logs.filter((x) => x.kind === 'nappy' && inDay(x)).length,
    medicines: logs.filter((x) => x.kind === 'medicine' && inDay(x)).length,
    sleepMs,
  };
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
    nightFeeds: inside.filter((x) => x.kind === 'feed' && isNight(x.at)).length,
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
