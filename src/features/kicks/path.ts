/** Where the footprints of the "Little steps" counter go, from 0 to 1 across and down the tap area. */
export const STEPS: readonly (readonly [number, number])[] = [
  [0.16, 0.9],
  [0.36, 0.82],
  [0.6, 0.76],
  [0.68, 0.62],
  [0.46, 0.54],
  [0.26, 0.45],
  [0.33, 0.32],
  [0.56, 0.27],
  [0.74, 0.18],
  [0.62, 0.08],
];
export const STAR = [0.84, 0.05] as const;

/** A smooth line through the points (a Catmull-Rom curve drawn as cubic Béziers), for an SVG path. */
export function smoothPath(points: readonly (readonly [number, number])[]): string {
  if (points.length < 2) return '';
  const p = points;
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i];
    const b = p[i];
    const c = p[i + 1];
    const e = p[i + 2] ?? c;
    const c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const c2 = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  return d;
}

/** The line under the count: how many are left to the goal, or that it was reached. Never a pass or a fail. */
export const toGoal = (count: number, goal: number) =>
  count >= goal ? `You reached ${goal}. Keep counting or tap Finish.` : `${goal - count} more to reach ${goal}`;
