/**
 * A parent's own trends. Pure, so it can be tested. Rules:
 * - it repeats what was noted; never a target, a range, a score or a comparison
 * - a day without an entry is a gap in the notes, never a zero
 * - moods are shown day by day and counted by name, never averaged
 */
import { addDays, dayOf, parseISODate } from '@/lib/dates';
import type { MeKind } from './kinds';

export type Entry = { id: string; kind: string; at: string; value: number | null; detail: string | null };
export type Period = 'week' | 'month' | 'all';
export type Bar = { key: string; name: string; value: number | null };

export const lastDays = (today: string, n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));

/** One number a day: the day's total, or for weight the last one typed. */
export function dayValue(kind: MeKind, entries: Entry[], day: string): number | null {
  const of = entries.filter((e) => e.kind === kind && e.value != null && dayOf(e.at) === day);
  if (!of.length) return null;
  if (kind === 'weight') return of.reduce((a, b) => (b.at >= a.at ? b : a)).value;
  return of.reduce((n, e) => n + e.value!, 0);
}

const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const shortDay = (d: string) => parseISODate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** Seven days, four weeks or six months. Weeks and months show the average of the days with an entry. */
export function bars(kind: MeKind, entries: Entry[], today: string, period: Period): Bar[] {
  if (period === 'week') {
    return lastDays(today, 7).map((d) => ({
      key: d,
      name: d === today ? 'Today' : parseISODate(d).toLocaleDateString('en-IN', { weekday: 'short' }),
      value: dayValue(kind, entries, d),
    }));
  }
  const mean = (days: string[]) => average(days.map((d) => dayValue(kind, entries, d)).filter((v): v is number => v != null));
  if (period === 'month') {
    return [3, 2, 1, 0].map((back) => {
      const days = lastDays(addDays(today, -7 * back), 7);
      return { key: days[0], name: shortDay(days[0]), value: mean(days) };
    });
  }
  const now = parseISODate(today);
  return Array.from({ length: 6 }, (_, i) => {
    const first = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const days = Array.from({ length: count }, (_x, d) => {
      const at = new Date(first.getFullYear(), first.getMonth(), d + 1);
      return dayOf(at.toISOString());
    });
    return { key: days[0], name: first.toLocaleDateString('en-IN', { month: 'short' }), value: mean(days) };
  });
}

/** How far back each choice reads. */
export const periodStart = (today: string, period: Period) => {
  if (period === 'week') return addDays(today, -6);
  if (period === 'month') return addDays(today, -27);
  const d = parseISODate(today);
  return dayOf(new Date(d.getFullYear(), d.getMonth() - 5, 1).toISOString());
};

export type MoodDay = { day: string; mood: number | null };
/** The last mood of each day, oldest first. */
export function moodDays(entries: { at: string; value: number | null }[], days: string[]): MoodDay[] {
  const last = new Map<string, { at: string; value: number }>();
  for (const e of entries) {
    if (e.value == null) continue;
    const d = dayOf(e.at);
    const seen = last.get(d);
    if (!seen || e.at >= seen.at) last.set(d, { at: e.at, value: e.value });
  }
  return days.map((day) => ({ day, mood: last.get(day)?.value ?? null }));
}

/** How many days had each mood. Only moods that came up. */
export function moodCounts(days: MoodDay[]): { mood: number; days: number }[] {
  const n = new Map<number, number>();
  for (const d of days) if (d.mood != null) n.set(d.mood, (n.get(d.mood) ?? 0) + 1);
  return [...n].map(([mood, count]) => ({ mood, days: count })).sort((a, b) => b.mood - a.mood);
}
