import { accountState, oneMoreDay, TRIAL_DAYS } from '../trial';

const start = '2026-12-12T10:00:00.000Z';
const at = (iso: string) => Date.parse(iso);
const base = { configured: true, checked: true, signedIn: false, startedAt: start, extraUntil: null, now: at(start) };

it('gives five full days, then asks for an account', () => {
  expect(accountState(base)).toEqual({ phase: 'trial', daysLeft: TRIAL_DAYS });
  expect(accountState({ ...base, now: at('2026-12-13T09:59:00Z') })).toEqual({ phase: 'trial', daysLeft: 5 });
  expect(accountState({ ...base, now: at('2026-12-15T11:00:00Z') })).toEqual({ phase: 'trial', daysLeft: 2 });
  expect(accountState({ ...base, now: at('2026-12-17T09:59:59Z') })).toEqual({ phase: 'trial', daysLeft: 1 });
  expect(accountState({ ...base, now: at('2026-12-17T10:00:00Z') })).toEqual({ phase: 'needed' });
});

it('never asks someone who is signed in, or a build without a server', () => {
  const late = at('2027-06-01T00:00:00Z');
  expect(accountState({ ...base, signedIn: true, now: late }).phase).toBe('signed_in');
  expect(accountState({ ...base, configured: false, now: late }).phase).toBe('off');
});

it('stays open while the saved sign-in is still being looked up', () => {
  expect(accountState({ ...base, checked: false, now: at('2027-06-01T00:00:00Z') }).phase).toBe('checking');
});

it('gives one more day when signing in failed, and no more than one', () => {
  const now = at('2026-12-20T08:00:00Z');
  const extraUntil = oneMoreDay(now);
  expect(accountState({ ...base, now, extraUntil })).toEqual({ phase: 'trial', daysLeft: 1 });
  // The screen had been open for three hours before the button was pressed.
  expect(accountState({ ...base, now: now - 3 * 3_600_000, extraUntil }).phase).toBe('trial');
  expect(accountState({ ...base, now: now + 86_400_000, extraUntil }).phase).toBe('needed');
  expect(accountState({ ...base, now, extraUntil: '2030-01-01T00:00:00Z' }).phase).toBe('needed');
});

it('a clock set back gives no extra days, and a damaged date does not shut anyone out', () => {
  expect(accountState({ ...base, now: at('2020-01-01T00:00:00Z') })).toEqual({ phase: 'trial', daysLeft: TRIAL_DAYS });
  expect(accountState({ ...base, startedAt: 'nonsense' }).phase).toBe('trial');
});
