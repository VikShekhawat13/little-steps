/** Pure kick-counter maths. Descriptive only: counts and times, never "normal" or "low". */
import { buildHeatmap, peakBlock, type Heatmap } from '@/features/observations/stats';
import { formatHour } from '@/lib/dates';
import { SESSION_GOAL } from './labels';

export type SessionTimes = {
  started_at: string;
  ended_at: string | null;
  paused_at: string | null;
  paused_ms: number;
};

/** Counting time so far, leaving out pauses. */
export function activeDurationMs(s: SessionTimes, nowMs: number = Date.now()): number {
  const end = s.ended_at ? Date.parse(s.ended_at) : nowMs;
  const openPause = s.paused_at ? Math.max(0, end - Date.parse(s.paused_at)) : 0;
  return Math.max(0, end - Date.parse(s.started_at) - s.paused_ms - openPause);
}

/** A session ends by itself after this long without an entry. With the counting screen open, the app asks first. */
export const IDLE_MS = 15 * 60_000;
/** How long the question on the counting screen waits for an answer. */
export const IDLE_ASK_MS = 5 * 60_000;
/** A session from a phone that isn't used any more is closed by the other one, but only after this long. */
const OTHER_PHONE_MS = 6 * 60 * 60_000;

/** The last thing that happened: a movement, a pause, a resume, or the start. */
export const lastActivityMs = (s: { started_at: string; updated_at: string }, movementTimes: string[]): number =>
  Math.max(Date.parse(s.started_at), Date.parse(s.updated_at) || 0, ...movementTimes.map((t) => Date.parse(t)));

export type IdleEnd = { what: 'end' | 'pause'; at: string };

/** Whether, and how, a session should close by itself now. Null: leave it alone. */
export function idleEnd(
  s: SessionTimes & { updated_at: string },
  movementTimes: string[],
  nowMs: number,
  limitMs: number,
  thisPhone: boolean
): IdleEnd | null {
  if (s.ended_at) return null;
  const last = lastActivityMs(s, movementTimes);
  if (nowMs - last < (thisPhone ? limitMs : Math.max(limitMs, OTHER_PHONE_MS))) return null;
  if (!movementTimes.length) return s.paused_at ? null : { what: 'pause', at: new Date(last + IDLE_MS).toISOString() };
  return { what: 'end', at: s.paused_at ?? new Date(last).toISOString() };
}

/** How long it took to reach the goal (10), from the start of the session; null if not reached. */
export function timeToGoalMs(startedAt: string, movementTimes: string[], goal = SESSION_GOAL): number | null {
  if (movementTimes.length < goal) return null;
  const sorted = [...movementTimes].sort();
  return Math.max(0, Date.parse(sorted[goal - 1]) - Date.parse(startedAt));
}

/** Spreads movements without an exact time evenly over their session, so they count on the right day and time of day. */
export function addedTimes(s: { started_at: string; ended_at: string | null; added_count: number }): string[] {
  const start = Date.parse(s.started_at);
  const length = s.ended_at ? Math.max(0, Date.parse(s.ended_at) - start) : 0;
  return Array.from({ length: s.added_count }, (_, i) => new Date(start + (length * (i + 0.5)) / s.added_count).toISOString());
}

export type WeekTrends = {
  heatmap: Heatmap;
  total: number;
  activeDays: number;
  summary: string;
};

/** Seven-day picture used on the Kicks screen. */
export function weekTrends(movementTimes: string[], endDay: string): WeekTrends {
  const heatmap = buildHeatmap(movementTimes, endDay, 7, 3);
  const activeDays = heatmap.cells.filter((row) => row.some((n) => n > 0)).length;
  const peak = peakBlock(heatmap);
  const summary = peak
    ? `Most movements in the last 7 days were logged between ${formatHour(peak.block * heatmap.blockHours)} and ${formatHour((peak.block + 1) * heatmap.blockHours)}.`
    : 'No movements logged in the last 7 days yet.';
  return { heatmap, total: heatmap.total, activeDays, summary };
}
