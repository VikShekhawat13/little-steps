/**
 * Free or Family, and what that opens. Pure rules, no storage and no server.
 *
 * Noting things down, reading every entry, reminders, contractions, the second parent, backup, export and
 * delete are free for everyone and must never be listed in `Feature`.
 */
export const TRIAL_PLAN_DAYS = 30;
/** Places on the name list for each parent. A name that got "Not for me" gives its place back. */
export const FREE_NAMES = 5;
/** Nothing is closed this soon after the birth. */
const CALM_DAYS = 14;
const DAY = 86_400_000;

/** What the server said last. Kept on the phone, so the plan also works without internet. */
export type PlanInfo = {
  plan: 'family' | 'free';
  source: 'gift' | 'trial' | null;
  /** When it ends. Null: no end, or no plan. */
  until: string | null;
  trialAvailable: boolean;
};

export type Feature = 'names' | 'look_back' | 'looks';

export type PlanState = {
  /** False: everything is open for everyone, whatever the plan. */
  limited: boolean;
  family: boolean;
  source: PlanInfo['source'];
  until: string | null;
  daysLeft: number | null;
  trialAvailable: boolean;
};

export function planState(info: PlanInfo | null, limited: boolean, now: number): PlanState {
  const left = info?.until ? Date.parse(info.until) - now : null;
  const family = info?.plan === 'family' && (left === null || left > 0);
  return {
    limited,
    family,
    source: family ? info.source : null,
    until: family ? info.until : null,
    daysLeft: family && left !== null ? Math.ceil(left / DAY) : null,
    // A trial that just ran out on this phone is not offered again before the server was asked.
    trialAvailable: info?.trialAvailable ?? false,
  };
}

export const isOpen = (p: Pick<PlanState, 'limited' | 'family'>) => !p.limited || p.family;

/** This week and the one before are open for everyone, and everything is in the first two weeks after the birth. */
export const lookBackOpen = (open: boolean, ageDays: number, unit: 'week' | 'month' | 'trends', back = 0) =>
  open || ageDays < CALM_DAYS || (unit === 'week' && back <= 1);

/** Reads the server's answer. Null when it makes no sense, so an odd answer never closes anything. */
export function readPlan(x: unknown): PlanInfo | null {
  if (typeof x !== 'object' || x === null) return null;
  const r = x as Record<string, unknown>;
  if (r.plan !== 'family' && r.plan !== 'free') return null;
  const until = typeof r.until === 'string' && !Number.isNaN(Date.parse(r.until)) ? r.until : null;
  return {
    plan: r.plan,
    source: r.source === 'gift' || r.source === 'trial' ? r.source : null,
    until,
    trialAvailable: r.trial_available === true,
  };
}
