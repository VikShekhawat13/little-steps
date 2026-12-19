import type { Contraction } from './repo';

export type TimedContraction = Contraction & {
  /** How long it lasted; null while it is running. */
  lastedMs: number | null;
  /** From the start of the one before to the start of this one; null for the first of a group. */
  sincePreviousMs: number | null;
};

/** A longer break than this starts a new group, so yesterday's last one isn't counted as an interval. */
export const NEW_GROUP_MS = 2 * 60 * 60_000;

/** Adds durations and intervals. Input and output are newest first. Describes, never interprets. */
export function withTimes(newestFirst: Contraction[]): TimedContraction[] {
  return newestFirst.map((x, i) => {
    const start = Date.parse(x.started_at);
    const before = newestFirst[i + 1];
    const gap = before ? start - Date.parse(before.started_at) : null;
    return {
      ...x,
      lastedMs: x.ended_at ? Math.max(0, Date.parse(x.ended_at) - start) : null,
      sincePreviousMs: gap != null && gap >= 0 && gap <= NEW_GROUP_MS ? gap : null,
    };
  });
}

/** A timer running longer than this was left on by mistake: the app asks how long it really was. */
export const FORGOTTEN_MS = 15 * 60_000;

const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** What was recorded in the last hour: how many, and the average length and interval. */
export function lastHour(list: TimedContraction[], now: number) {
  const recent = list.filter((x) => now - Date.parse(x.started_at) <= 60 * 60_000);
  return {
    count: recent.length,
    lastedMs: average(recent.flatMap((x) => (x.lastedMs == null ? [] : [x.lastedMs]))),
    apartMs: average(recent.flatMap((x) => (x.sincePreviousMs == null ? [] : [x.sincePreviousMs]))),
  };
}

/** One breath to follow while a contraction is timed: 4 seconds in, 6 seconds out. Only a help, nothing is measured. */
export const BREATH_IN_MS = 4000;
export const BREATH_MS = 10_000;

/** Where in the breath this moment is, so the circle and its words agree even when the screen opens halfway. */
export function breathPhase(elapsedMs: number): { inhale: boolean; leftMs: number } {
  const t = ((elapsedMs % BREATH_MS) + BREATH_MS) % BREATH_MS;
  return t < BREATH_IN_MS ? { inhale: true, leftMs: BREATH_IN_MS - t } : { inhale: false, leftMs: BREATH_MS - t };
}

const HOUR = 60 * 60_000;

/**
 * One soft hill for each contraction of the last hour, for an SVG path: placed where it started, as wide and as
 * tall as it was long. Pictures what was timed and nothing else.
 */
export function hourHills(list: TimedContraction[], now: number, width: number, height: number): string[] {
  const base = height - 2;
  return list
    .filter((x) => now - Date.parse(x.started_at) <= HOUR)
    .map((x) => {
      const start = Date.parse(x.started_at);
      const ms = x.lastedMs ?? Math.max(0, now - start);
      const half = Math.max(4, Math.min(width / 10, (width * ms * 4) / HOUR));
      // The newest one sits right at "now": keep the whole hill inside.
      const mid = Math.min(width - half, Math.max(half, width * (1 - (now - start) / HOUR)));
      const top = base - Math.min(base - 4, 12 + (ms / 90_000) * (base - 16));
      return `M${(mid - half).toFixed(1)} ${base} Q${mid.toFixed(1)} ${(2 * top - base).toFixed(1)} ${(mid + half).toFixed(1)} ${base} Z`;
    });
}

/** How much of a bar a contraction fills: a minute and a half is a full bar. */
export const barShare = (ms: number) => Math.max(0.03, Math.min(1, ms / 90_000));
