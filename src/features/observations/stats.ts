/**
 * Shared maths for "timestamped event" features (kicks today; feeds, nappies and sleep later).
 * Pure functions only, so they are easy to test. Everything is descriptive: counts and times,
 * never a judgement such as "normal" or "low".
 */
import { addDays, dayOf, formatHour } from '@/lib/dates';

export type Heatmap = {
  /** Local days, oldest first. */
  days: string[];
  /** Hours per block, e.g. 3 → 8 blocks a day. */
  blockHours: number;
  /** cells[dayIndex][blockIndex] = number of events. */
  cells: number[][];
  max: number;
  total: number;
};

/** Count events per day × time-of-day block for the `days` days ending on `endDay`. */
export function buildHeatmap(timestamps: string[], endDay: string, days = 7, blockHours = 3): Heatmap {
  const blocks = Math.ceil(24 / blockHours);
  const dayList = Array.from({ length: days }, (_, i) => addDays(endDay, i - days + 1));
  const index = new Map(dayList.map((d, i) => [d, i]));
  const cells = dayList.map(() => new Array<number>(blocks).fill(0));
  let total = 0;
  for (const ts of timestamps) {
    const di = index.get(dayOf(ts));
    if (di === undefined) continue;
    const block = Math.floor(new Date(ts).getHours() / blockHours);
    cells[di][block] += 1;
    total += 1;
  }
  const max = Math.max(0, ...cells.flat());
  return { days: dayList, blockHours, cells, max, total };
}

/** Totals per time-of-day block across all days. */
export function blockTotals(h: Heatmap): number[] {
  const blocks = h.cells[0]?.length ?? 0;
  return Array.from({ length: blocks }, (_, b) => h.cells.reduce((sum, row) => sum + row[b], 0));
}

/** The busiest time-of-day block, or null when there are no events. Ties go to the earliest block. */
export function peakBlock(h: Heatmap): { block: number; count: number; label: string } | null {
  const totals = blockTotals(h);
  let best = -1;
  totals.forEach((n, i) => {
    if (n > 0 && (best === -1 || n > totals[best])) best = i;
  });
  if (best === -1) return null;
  return { block: best, count: totals[best], label: blockLabel(best, h.blockHours) };
}

/** "9 pm – midnight" for block 7 of 3-hour blocks. */
export function blockLabel(block: number, blockHours: number): string {
  return `${formatHour(block * blockHours)} – ${formatHour((block + 1) * blockHours)}`;
}

/** Short label for a heatmap column, e.g. "9p". */
export function blockShortLabel(block: number, blockHours: number): string {
  const h = block * blockHours;
  if (h === 0) return '12a';
  if (h === 12) return '12p';
  return `${h % 12}${h < 12 ? 'a' : 'p'}`;
}

/** Events per local day for the given days. */
export function dailyCounts(timestamps: string[], days: string[]): number[] {
  const index = new Map(days.map((d, i) => [d, i]));
  const counts = days.map(() => 0);
  for (const ts of timestamps) {
    const i = index.get(dayOf(ts));
    if (i !== undefined) counts[i] += 1;
  }
  return counts;
}
