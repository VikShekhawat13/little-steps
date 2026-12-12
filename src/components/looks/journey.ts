import { PREGNANCY_DAYS } from '@/features/household/pregnancy';
import { addDays } from '@/lib/dates';

/** Everything here is calendar arithmetic for decoration. It never says how baby is developing. */

export const GROW_EVERY_WEEKS = 4;
export const PLANT_COUNT = 10;
/** How many plants the jungle has by this week. The first one is there from the start. */
export const plantsGrown = (weeks: number) =>
  Math.min(PLANT_COUNT, Math.floor(Math.max(0, weeks) / GROW_EVERY_WEEKS) + 1);

export const COLOUR_EVERY_WEEKS = 5;
/** The week a sketchbook drawing can be coloured in. */
export const colourWeek = (index: number) => index * COLOUR_EVERY_WEEKS;

export type Stop = { week: number; title: string; date: string };

/** Stops along the trail, dated from the due date. */
export function trailStops(dueDate: string): Stop[] {
  const start = addDays(dueDate, -PREGNANCY_DAYS);
  const at = (week: number, title: string): Stop => ({ week, title, date: addDays(start, week * 7) });
  return [
    at(14, 'Second trimester begins'),
    at(20, 'Halfway there'),
    at(28, 'Third trimester begins'),
    at(36, 'Four weeks to go'),
    at(40, 'Due date'),
  ];
}

/** A gently winding path across a w × h box; t runs from 0 to 1. */
export function trailPoint(t: number, w: number, h: number): { x: number; y: number } {
  const k = Math.min(1, Math.max(0, t));
  return { x: k * w, y: h / 2 + Math.sin(k * Math.PI * 3) * (h / 2) };
}

export function trailPath(from: number, to: number, w: number, h: number, steps = 60): string {
  const points = Array.from({ length: steps + 1 }, (_, i) => trailPoint(from + ((to - from) * i) / steps, w, h));
  return points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}
