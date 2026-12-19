/**
 * Free next to Family, and when to show it. Pure: no storage, no server. Shown by src/app/plans.tsx.
 *
 * The comparison only lists what is built. Free never loses anything: noting down, reading everything, both parents,
 * backup, reminders, export and delete stay free.
 */
import { FREE_NAMES, TRIAL_PLAN_DAYS } from './plan';

export type Cell = true | false | string;
export type CompareRow = { icon: string; label: string; free: Cell; family: Cell };

export const COMPARE: CompareRow[] = [
  { icon: 'create', label: 'Note down everything, and read all of it', free: true, family: true },
  { icon: 'people', label: 'Both parents, with the encrypted backup', free: true, family: true },
  { icon: 'notifications', label: 'Reminders, contraction timer, export', free: true, family: true },
  { icon: 'heart', label: 'Baby names', free: `${FREE_NAMES} each`, family: 'As many as you like' },
  { icon: 'stats-chart', label: 'Weeks, months and trends', free: 'This week', family: 'All of them' },
  { icon: 'people-circle', label: 'Family circle: up to 6 relatives follow along and send love', free: false, family: true },
  { icon: 'color-palette', label: 'The Little Sky and Little Jungle themes, and second styles', free: false, family: true },
];

/** Why the comparison opened. Each says what the parent just reached for. */
export type Reason = 'names' | 'trends' | 'looks' | 'circle' | 'trial-ended' | 'explore';

export const REASONS: Record<Reason, { title: string; body: string }> = {
  names: { title: 'More names with Family', body: `Free has room for ${FREE_NAMES} names for each parent. Family has no limit.` },
  trends: { title: 'See every week with Family', body: 'Free shows this week. Family puts all your weeks and months side by side.' },
  looks: { title: 'More looks with Family', body: 'Little Sky, Little Jungle and the second styles come with Family.' },
  circle: { title: 'Bring the grandparents in', body: 'With Family, up to 6 relatives follow along on their own phones and send love.' },
  'trial-ended': { title: 'Your Family trial has ended', body: 'Everything you saved is still here. Keep the extras with Family, or carry on with Free.' },
  explore: { title: 'Free or Family?', body: 'Free stays free. Family adds a few extras for the whole family.' },
};

export const isReason = (x: unknown): x is Reason => typeof x === 'string' && x in REASONS;

export const TRIAL_LINE = `${TRIAL_PLAN_DAYS} days of Family, free. No card, no commitment.`;

const DAY = 86_400_000;
/** "Done" on the Today item hides it this long. */
export const NUDGE_EVERY_DAYS = 14;
/** A new phone gets a few days to settle in before Today mentions the plan. */
const NUDGE_AFTER_DAYS = 3;
/** How long after the end of a trial the comparison may still open by itself. */
const TRIAL_ENDED_DAYS = 7;

/** Should Today gently mention Family? Never while it's open anyway, or in the calm weeks after a birth. */
export function familyNudge(x: { limited: boolean; family: boolean; calm: boolean; firstUsedAt: string | null; now: number }): boolean {
  if (!x.limited || x.family || x.calm) return false;
  const first = x.firstUsedAt ? Date.parse(x.firstUsedAt) : x.now;
  return x.now - first >= NUDGE_AFTER_DAYS * DAY;
}

/** One key every 14 days: "Done" hides the item until the next one. */
export const nudgeKey = (now: number) => `family:${Math.floor(now / (NUDGE_EVERY_DAYS * DAY))}`;

/** Open the comparison by itself because a trial just ended? Once for each trial, within a week of its end. */
export function trialEndedPopup(x: {
  limited: boolean;
  family: boolean;
  calm: boolean;
  trialUntil: string | null;
  shownFor: string | null;
  now: number;
}): boolean {
  if (!x.limited || x.family || x.calm || !x.trialUntil || x.shownFor === x.trialUntil) return false;
  const ended = Date.parse(x.trialUntil);
  return ended <= x.now && x.now - ended < TRIAL_ENDED_DAYS * DAY;
}
