/**
 * The first days without an account, and what happens after them. Pure rules, no storage.
 *
 * The app must never shut a family out because of us: while it isn't known whether someone is signed in,
 * in builds without a server, and when the sign-in email can't be sent, it stays open.
 */
export const TRIAL_DAYS = 5;
const DAY = 86_400_000;

export type AccountState =
  /** This build has no server, so there are no accounts. */
  | { phase: 'off' }
  /** Still looking up the saved sign-in (slow without internet). */
  | { phase: 'checking' }
  | { phase: 'signed_in' }
  | { phase: 'trial'; daysLeft: number }
  | { phase: 'needed' };

export function accountState(x: {
  configured: boolean;
  /** False until the saved sign-in has been looked up. */
  checked: boolean;
  signedIn: boolean;
  startedAt: string | null;
  /** One more day, given when signing in didn't work. */
  extraUntil: string | null;
  now: number;
}): AccountState {
  if (!x.configured) return { phase: 'off' };
  if (x.signedIn) return { phase: 'signed_in' };
  if (!x.checked) return { phase: 'checking' };
  const start = x.startedAt ? Date.parse(x.startedAt) : NaN;
  if (Number.isNaN(start)) return { phase: 'trial', daysLeft: TRIAL_DAYS };
  // A clock that was set back must not give more than the full period.
  const left = Math.min(TRIAL_DAYS * DAY, start + TRIAL_DAYS * DAY - x.now);
  if (left > 0) return { phase: 'trial', daysLeft: Math.ceil(left / DAY) };
  const extra = x.extraUntil ? Date.parse(x.extraUntil) - x.now : 0;
  // `now` is when the app was last opened, so the day can look longer than a day. Far more than that is a clock that was changed.
  if (extra > 0 && extra <= 2 * DAY) return { phase: 'trial', daysLeft: 1 };
  return { phase: 'needed' };
}

export const oneMoreDay = (now: number) => new Date(now + DAY).toISOString();
