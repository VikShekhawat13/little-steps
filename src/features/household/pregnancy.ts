import { addDays, daysBetween } from '@/lib/dates';

export const PREGNANCY_DAYS = 280;

export function dueDateFromLmp(lmp: string): string {
  return addDays(lmp, PREGNANCY_DAYS);
}

export type PregnancyProgress = {
  /** Completed weeks + days, e.g. 34w 2d. */
  weeks: number;
  days: number;
  /** Days until the due date (negative once it has passed). */
  daysToGo: number;
  trimester: 1 | 2 | 3;
  /** 0..1 through a 40-week pregnancy. */
  fraction: number;
  /** The date the next week starts. */
  nextWeekStarts: string;
};

/** Purely calendar arithmetic from the due date; no medical interpretation. */
export function pregnancyProgress(dueDate: string, on: string): PregnancyProgress {
  const lmp = addDays(dueDate, -PREGNANCY_DAYS);
  const elapsed = Math.max(0, daysBetween(lmp, on));
  const weeks = Math.floor(elapsed / 7);
  return {
    weeks,
    days: elapsed % 7,
    daysToGo: daysBetween(on, dueDate),
    trimester: weeks < 14 ? 1 : weeks < 28 ? 2 : 3,
    fraction: Math.min(1, elapsed / PREGNANCY_DAYS),
    nextWeekStarts: addDays(lmp, (weeks + 1) * 7),
  };
}

/** Sensible bounds for the due-date picker: up to ~2 weeks past, ~10 months ahead. */
export function dueDateBounds(on: string): { min: string; max: string } {
  return { min: addDays(on, -21), max: addDays(on, 300) };
}
