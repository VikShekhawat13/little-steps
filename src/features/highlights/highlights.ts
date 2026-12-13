import { periodStats, weekNumber, weekRange, type DayStats, type PeriodStats, type StatRow } from '@/features/baby/stats';
import { addAge, addDays, dayOf, daysBetween, formatDate, parseISODate } from '@/lib/dates';

/**
 * Weekly and monthly looks back, trends, and what is coming up. Everything is worked out on the phone
 * from the family's own entries. Rules (see docs/ARCHITECTURE.md, "Highlights"):
 * - never "good", "low", "normal" or "more than last week"; fewer feeds is not an achievement
 * - a day without entries is a gap in the notes, never a zero
 * - looking ahead covers dates and shopping only, never health, growth or the next feed
 */

export type Range = { from: string; to: string };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Month 1 runs from the day of birth to the day before the same date next month. */
export const monthRange = (birthDate: string, month: number): Range => ({
  from: addAge(birthDate, `P${month - 1}M`),
  to: addDays(addAge(birthDate, `P${month}M`), -1),
});
export function monthNumber(birthDate: string, day: string): number {
  let month = 1;
  while (month < 1200 && monthRange(birthDate, month).to < day) month += 1;
  return month;
}

/** Warm words about the effort, for the family as a whole. Never about the baby's numbers. */
export function kindWords(s: Pick<PeriodStats, 'entries' | 'nightFeeds'>, over = true): string {
  if (s.entries === 0 && !over) return 'What you write down will gather here, for you to look back on.';
  if (s.entries === 0) return 'Not much written down, and that is fine. You were busy with the real thing.';
  if (s.nightFeeds > 0) return `${plural(s.nightFeeds, 'feed')} logged between 10 pm and 6 am. That’s a lot of love in the dark.`;
  return `${plural(s.entries, 'little moment')} of care written down. Every one of them counts.`;
}

/** "Logged on 5 of 7 days", or null when every day has something. */
export function gapNote(s: PeriodStats): string | null {
  if (!s.entries || s.daysLogged === s.days.length) return null;
  return `Logged on ${s.daysLogged} of ${plural(s.days.length, 'day')}. The other days are only missing notes.`;
}

export type Metric = 'feeds' | 'nappies' | 'sleep' | 'play';
/** Feeds and nappies are counted, sleep is in hours, play in minutes. */
export const metricOf = (d: DayStats, metric: Metric) => (metric === 'sleep' ? d.sleepMs / 3_600_000 : metric === 'play' ? Math.round(d.playMs / 60_000) : d[metric]);
export type WeekPoint = { week: number; /** Average per day that has entries of this kind; null without any. */ value: number | null; daysUsed: number };

/**
 * Average per logged day for the last `count` weeks of baby's life, oldest first.
 * Today is left out, because it isn't over yet.
 */
export function weeklyTrend(logs: StatRow[], birthDate: string, today: string, metric: Metric, now: number, count = 6): WeekPoint[] {
  const current = weekNumber(birthDate, today);
  const first = Math.max(1, current - count + 1);
  const points: WeekPoint[] = [];
  for (let week = first; week <= current; week++) {
    const { from, to } = weekRange(birthDate, week);
    const values = periodStats(logs, from, to, now)
      .days.filter((d) => d.day < today)
      .map((d) => metricOf(d, metric))
      .filter((v) => v > 0);
    points.push({ week, value: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null, daysUsed: values.length });
  }
  return points;
}

/** The next "8 weeks old" or "5 months old". Weeks until three months, months until two years, then years. */
export function nextAge(birthDate: string, today: string): { label: string; on: string } {
  const days = daysBetween(birthDate, today);
  if (addAge(birthDate, 'P3M') > today) {
    const weeks = Math.floor(days / 7) + 1;
    const on = addDays(birthDate, weeks * 7);
    if (on < addAge(birthDate, 'P3M')) return { label: `${plural(weeks, 'week')} old`, on };
    return { label: '3 months old', on: addAge(birthDate, 'P3M') };
  }
  for (let m = 4; m < 24; m++) {
    const on = addAge(birthDate, `P${m}M`);
    if (on > today) return m === 12 ? { label: '1 year old', on } : { label: `${m} months old`, on };
  }
  for (let y = 2; ; y++) {
    const on = addAge(birthDate, `P${y}Y`);
    if (on > today) return { label: `${y} years old`, on };
  }
}

/** Nappies for a week at the pace of the last 7 full days, rounded up to 5. Needs 4 days with nappies logged. */
export function nappiesPerWeek(logs: StatRow[], birthDate: string, today: string, now: number): number | null {
  const from = [addDays(today, -7), birthDate].sort()[1];
  if (from >= today) return null;
  const days = periodStats(logs, from, addDays(today, -1), now).days.filter((d) => d.nappies > 0);
  if (days.length < 4) return null;
  return Math.ceil((days.reduce((n, d) => n + d.nappies, 0) / days.length) * 7 / 5) * 5;
}

export function lookAhead(input: { birthDate: string; logs: StatRow[]; vaccineDates: string[]; today: string; now: number }): string[] {
  const { birthDate, logs, vaccineDates, today, now } = input;
  const next = nextAge(birthDate, today);
  const inDays = daysBetween(today, next.on);
  const when = inDays === 1 ? 'tomorrow' : inDays < 7 ? `on ${parseISODate(next.on).toLocaleDateString('en-IN', { weekday: 'long' })}` : `on ${formatDate(next.on, { year: false })}`;
  const out = [`${next.label} ${when}`];
  const soon = vaccineDates.filter((d) => d >= today && d <= addDays(today, 14)).length;
  if (soon) out.push(`${plural(soon, 'vaccine')} in the next 2 weeks`);
  const nappies = nappiesPerWeek(logs, birthDate, today, now);
  if (nappies) out.push(`About ${nappies} nappies next week at this pace, for the shopping list`);
  return out;
}

/** Which week the card on Today shows: in the first two days of a new week, the one that just ended. */
export function weekForToday(birthDate: string, today: string): { week: number; finished: boolean } {
  const week = weekNumber(birthDate, today);
  const dayInWeek = daysBetween(weekRange(birthDate, week).from, today);
  return week > 1 && dayInWeek < 2 ? { week: week - 1, finished: true } : { week, finished: false };
}

/** 7 pm on the day each of the next weeks is complete. */
export function weekReadyTimes(birthDate: string, now: Date, count = 4): Date[] {
  const day = dayOf(now.toISOString());
  const out: Date[] = [];
  for (let week = weekNumber(birthDate, day) - 1; out.length < count; week++) {
    if (week < 1) continue;
    const at = parseISODate(addDays(weekRange(birthDate, week).to, 1));
    at.setHours(19, 0, 0, 0);
    if (at > now) out.push(at);
  }
  return out;
}
