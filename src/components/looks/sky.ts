/** Little Sky: where things are in a 360 x 176 sky. Pure, so it can be tested. */

/** Evening and night, as in the other scenes. */
export const isNightHour = (hour: number) => hour < 6 || hour >= 19;

export const WEEK_STARS = 40;

/** Forty places along a heart, starting at the bottom: one more lights up with every finished week. */
export const heart: readonly { x: number; y: number }[] = Array.from({ length: WEEK_STARS }, (_, i) => {
  const t = Math.PI + (i / WEEK_STARS) * Math.PI * 2;
  const x = 16 * Math.sin(t) ** 3;
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return { x: 98 + x * 3.6, y: 56 - y * 3.1 };
});
export const weekStars = (weeks: number) => Math.max(0, Math.min(WEEK_STARS, weeks));

/** No more than this are drawn; the words keep counting. */
export const LIGHTS_MAX = 24;
/** A steady place for each light of today: the same one every time, spread without a pattern. */
export function lightPlace(i: number): { x: number; y: number; size: number } {
  // Eight columns and three rows below the moon, taken in a mixed order and nudged a little.
  const spot = (i * 7) % LIGHTS_MAX;
  const nudge = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
  return { x: 176 + (spot % 8) * 20 + nudge(i + 1) * 10, y: 80 + Math.floor(spot / 8) * 13 + nudge(i + 50) * 7, size: 7 + (i % 3) * 2 };
}

/** Never says "only", "less" or "missed": an empty sky is a calm one. */
export function lightsLine(n: number, baby: boolean): string {
  const what = baby ? (n === 1 ? 'lantern' : 'lanterns') : n === 1 ? 'star' : 'stars';
  if (!n) return baby ? 'A calm sky. What you note sends up a lantern.' : 'A calm sky. What you note lights a star.';
  return `${n} ${what} in your sky today.`;
}
