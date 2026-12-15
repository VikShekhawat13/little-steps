/** The day as a clock: midnight at the top, noon at the bottom, going round clockwise. */

const point = (at: number, cx: number, cy: number, r: number) => {
  const a = at * 2 * Math.PI - Math.PI / 2;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
};

/** An SVG arc for the part of the day from `from` to `from + width` (both 0 to 1). */
export function ringArc(from: number, width: number, cx: number, cy: number, r: number): string {
  const w = Math.min(Math.max(width, 0.004), 0.998);
  const [x1, y1] = point(from, cx, cy, r);
  const [x2, y2] = point(from + w, cx, cy, r);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 ${w > 0.5 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

/** The end of the clock hand for a moment of the day (0 to 1). */
export const handAt = (at: number, cx: number, cy: number, r: number) => point(at, cx, cy, r);
