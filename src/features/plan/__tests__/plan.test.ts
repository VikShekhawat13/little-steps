/// <reference types="node" />
/** What is free, when a plan ends, and what happens without internet, against a real database and a pretend server. */
import { DatabaseSync } from 'node:sqlite';

import { migrations } from '@/db/migrations';
import { createHousehold } from '@/features/household/repo';
import { answerName, listNames, removeName, suggestName } from '@/features/names/repo';
import { useSettings } from '@/features/settings/store';
import { calmAfterBirth, FREE_NAMES, isOpen, lookBackOpen, planState, readPlan, shouldStartTrial, type PlanInfo } from '../plan';
import { forgetPlan, refreshPlan, startPlanTrial } from '../store';

type Bind = (string | number | null)[];
let raw: DatabaseSync;
let tick = 0;
let mockCurrent: unknown;
jest.mock('@/db/client', () => ({ getDatabase: () => mockCurrent }));
jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return { getRandomBytes: (n: number) => new Uint8Array(crypto.randomBytes(n)) };
});
const mockRpc = jest.fn();
jest.mock('@/sync/supabase', () => ({
  ...jest.requireActual<typeof import('@/sync/supabase')>('@/sync/supabase'),
  syncConfigured: true,
  supabase: () => ({ rpc: mockRpc }),
}));

const now = Date.parse('2031-01-10T12:00:00Z');
const gift: PlanInfo = { plan: 'family', source: 'gift', until: null, trialAvailable: true };
const trial = (until: string): PlanInfo => ({ plan: 'family', source: 'trial', until, trialAvailable: false });
const saved = () => useSettings.getState().plan;

beforeEach(async () => {
  raw = new DatabaseSync(':memory:');
  for (const m of migrations) raw.exec(m);
  mockCurrent = {
    deviceId: 'phone',
    clock: { now: () => String(++tick).padStart(8, '0'), receive: () => undefined },
    db: {
      getFirstAsync: async (sql: string, args: Bind = []) => raw.prepare(sql).get(...args) ?? null,
      getAllAsync: async (sql: string, args: Bind = []) => raw.prepare(sql).all(...args),
      runAsync: async (sql: string, args: Bind = []) => raw.prepare(sql).run(...args),
      withTransactionAsync: async (job: () => Promise<void>) => {
        raw.exec('BEGIN');
        await job();
        raw.exec('COMMIT');
      },
    },
  };
  useSettings.getState().resetToDefaults();
  mockRpc.mockReset();
  await forgetPlan();
});

describe('which plan', () => {
  it('everything is open while the limits are off', () => {
    expect(isOpen(planState(null, false, now))).toBe(true);
    expect(isOpen(planState(null, true, now))).toBe(false);
    expect(isOpen(planState(gift, true, now))).toBe(true);
  });

  it('a gift without an end stays, and one with an end runs out by itself, also offline', () => {
    expect(planState(gift, true, now)).toMatchObject({ family: true, source: 'gift', daysLeft: null });
    expect(planState(trial('2031-01-12T11:00:00Z'), true, now)).toMatchObject({ family: true, source: 'trial', daysLeft: 2 });
    expect(planState(trial('2031-01-10T11:59:00Z'), true, now)).toMatchObject({ family: false, source: null, daysLeft: null, trialAvailable: false });
  });

  it('reads the server’s answer and ignores an odd one', () => {
    expect(readPlan({ plan: 'family', source: 'gift', until: null, trial_available: true })).toEqual(gift);
    expect(readPlan({ plan: 'family', source: 'something new', until: 'soon' })).toEqual({ plan: 'family', source: null, until: null, trialAvailable: false });
    for (const odd of [null, 'family', {}, { plan: 'gold' }]) expect(readPlan(odd)).toBeNull();
  });
});

it('this week, last week and the first two weeks with baby are open for everyone', () => {
  expect([0, 1, 2].map((back) => lookBackOpen(false, 60, 'week', back))).toEqual([true, true, false]);
  expect([lookBackOpen(false, 60, 'month'), lookBackOpen(false, 60, 'trends'), lookBackOpen(true, 60, 'month')]).toEqual([false, false, true]);
  expect([lookBackOpen(false, 13, 'month'), lookBackOpen(false, 14, 'trends')]).toEqual([true, false]);
});

describe('asking the server', () => {
  it('keeps the last answer when the server can’t be reached, and asks again next time', async () => {
    mockRpc.mockResolvedValueOnce({ data: { plan: 'family', source: 'gift', until: null, trial_available: true }, error: null });
    await refreshPlan(true);
    expect(saved()).toEqual(gift);
    mockRpc.mockRejectedValueOnce(new Error('fetch failed'));
    await refreshPlan(true);
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'Could not find the function public.my_plan' } });
    await refreshPlan();
    expect(saved()).toEqual(gift);
    mockRpc.mockResolvedValueOnce({ data: { plan: 'free', source: null, until: null, trial_available: true }, error: null });
    await refreshPlan();
    expect(saved()?.plan).toBe('free');
    await refreshPlan();
    expect(mockRpc).toHaveBeenCalledTimes(4);
  });

  it('is still known after a restart, and gone after signing out', async () => {
    mockRpc.mockResolvedValueOnce({ data: { plan: 'family', source: 'gift', until: null, trial_available: true }, error: null });
    await refreshPlan(true);
    await useSettings.getState().load();
    expect(saved()).toEqual(gift);
    await forgetPlan();
    await useSettings.getState().load();
    expect(saved()).toBeNull();
  });

  it('starts the 30 days, or says why not', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: new Error('Failed to fetch') });
    await expect(startPlanTrial()).rejects.toThrow(/No internet/);
    expect(saved()).toBeNull();
    mockRpc.mockResolvedValueOnce({ data: { plan: 'family', source: 'trial', until: '2031-02-09T12:00:00Z', trial_available: false }, error: null });
    await startPlanTrial();
    expect(mockRpc).toHaveBeenLastCalledWith('start_trial');
    expect(saved()).toEqual(trial('2031-02-09T12:00:00Z'));
  });
});

it('five names for each parent; a match is free and “Not for me” gives the place back', async () => {
  await createHousehold({ nickname: 'Us', dueDate: '2031-06-01', lmpDate: null });
  for (const n of ['Asha', 'Bela', 'Charu', 'Diya', 'Esha']) expect(await suggestName('mom', n, '', FREE_NAMES)).toBe('sent');
  expect(await suggestName('mom', 'Falak', '', FREE_NAMES)).toBe('full');
  expect(await suggestName('mom', 'asha', '', FREE_NAMES)).toBe('already');
  expect(await suggestName('dad', 'Gita', '', FREE_NAMES)).toBe('sent');
  expect(await suggestName('mom', 'Gita', '', FREE_NAMES)).toBe('match');
  await answerName({ name: 'Bela' }, 'no', 'dad');
  expect(await suggestName('mom', 'Falak', '', FREE_NAMES)).toBe('sent');
  await removeName({ name: 'Asha' });
  expect(await suggestName('mom', 'Hema', '', FREE_NAMES)).toBe('sent');
  expect(await suggestName('mom', 'Ira', '', FREE_NAMES)).toBe('full');
  // With the plan, and nothing is lost when it ends.
  expect(await suggestName('mom', 'Ira', '')).toBe('sent');
  expect(await listNames()).toHaveLength(8);
});

describe('the trial on sign-up', () => {
  const now = Date.parse('2027-01-10T12:00:00Z');
  it('starts only for a new account made while signing up a new family', () => {
    expect(shouldStartTrial({ intent: true, createdAt: '2027-01-10T11:59:00Z', now })).toBe(true);
    // Signing in again to an older account.
    expect(shouldStartTrial({ intent: true, createdAt: '2026-12-01T10:00:00Z', now })).toBe(false);
    // Joining a partner, or a relative following a family.
    expect(shouldStartTrial({ intent: false, createdAt: '2027-01-10T11:59:00Z', now })).toBe(false);
    expect(shouldStartTrial({ intent: true, createdAt: null, now })).toBe(false);
  });

  it('keeps the first two weeks after the birth calm', () => {
    expect(calmAfterBirth('2027-01-01', now)).toBe(true);
    expect(calmAfterBirth('2026-12-20', now)).toBe(false);
    expect(calmAfterBirth(null, now)).toBe(false);
  });
});

describe('a bought plan', () => {
  const now = Date.parse('2027-06-10T12:00:00Z');
  it('reads who paid and whether it renews', () => {
    const info = readPlan({ plan: 'family', source: 'paid', until: '2028-06-01T00:00:00Z', trial_available: false, paid_by_me: true, renews: false });
    expect(info).toMatchObject({ source: 'paid', paidByMe: true, renews: false });
    const s = planState(info, true, now);
    expect(s).toMatchObject({ family: true, paidByMe: true, renews: false });
  });

  it('stays open for 3 days after its end date, while the renewal reaches the server', () => {
    const info = readPlan({ plan: 'family', source: 'paid', until: '2027-06-09T00:00:00Z', trial_available: false, paid_by_me: false, renews: true });
    expect(planState(info, true, now)).toMatchObject({ family: true, daysLeft: 0, paidByMe: false });
    expect(planState(info, true, Date.parse('2027-06-13T00:00:01Z')).family).toBe(false);
    // A trial gets no such days.
    const trial = readPlan({ plan: 'family', source: 'trial', until: '2027-06-09T00:00:00Z', trial_available: false });
    expect(planState(trial, true, now).family).toBe(false);
  });
});
