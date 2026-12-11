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

/** How long it took to reach the goal (10), from the start of the session; null if not reached. */
export function timeToGoalMs(startedAt: string, movementTimes: string[], goal = SESSION_GOAL): number | null {
  if (movementTimes.length < goal) return null;
  const sorted = [...movementTimes].sort();
  return Math.max(0, Date.parse(sorted[goal - 1]) - Date.parse(startedAt));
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
