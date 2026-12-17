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
  source: 'paid' | 'gift' | 'trial' | null;
  /** When it ends. Null: no end, or no plan. */
  until: string | null;
  trialAvailable: boolean;
  /** Bought: by this person (they manage it in Google Play), and whether it renews. */
  paidByMe?: boolean;
  renews?: boolean;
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
  paidByMe: boolean;
  renews: boolean;
};

/** A renewal can reach the server a little after the end date: a bought plan stays open this long meanwhile. */
const PAID_GRACE = 3 * DAY;

export function planState(info: PlanInfo | null, limited: boolean, now: number): PlanState {
  const left = info?.until ? Date.parse(info.until) - now : null;
  const grace = info?.source === 'paid' ? PAID_GRACE : 0;
  const family = info?.plan === 'family' && (left === null || left + grace > 0);
  return {
    limited,
    family,
    source: family ? info.source : null,
    until: family ? info.until : null,
    daysLeft: family && left !== null ? Math.max(0, Math.ceil(left / DAY)) : null,
    // A trial that just ran out on this phone is not offered again before the server was asked.
    trialAvailable: info?.trialAvailable ?? false,
    paidByMe: family && info.source === 'paid' && info.paidByMe === true,
    renews: family && info.source === 'paid' && info.renews !== false,
  };
}

/** Accounts made this recently count as new: the trial is for people who create an account, not for signing in again. */
const NEW_ACCOUNT_MS = DAY;

/** Start the 30 days now? Only for a new account made while signing up a new family (not joining one, not a relative). */
export const shouldStartTrial = (x: { intent: boolean; createdAt: string | null | undefined; now: number }) =>
  x.intent && !!x.createdAt && x.now - Date.parse(x.createdAt) < NEW_ACCOUNT_MS;

/** In the first two weeks after the birth the app never asks for anything, payment included. */
export const calmAfterBirth = (birthDate: string | null | undefined, now: number) =>
  !!birthDate && now - Date.parse(`${birthDate}T00:00:00`) < CALM_DAYS * DAY;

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
    source: r.source === 'paid' || r.source === 'gift' || r.source === 'trial' ? r.source : null,
    until,
    trialAvailable: r.trial_available === true,
    ...(r.source === 'paid' ? { paidByMe: r.paid_by_me === true, renews: r.renews !== false } : {}),
  };
}
