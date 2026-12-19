/// <reference types="node" />
/** Signing in and out, being offline, and the weekly "still in use" mark, against a pretend server and a real database. */
import { DatabaseSync } from 'node:sqlite';

import { AuthError, AuthRetryableFetchError } from '@supabase/supabase-js';

import { migrations } from '@/db/migrations';
import { markActive, weekStart } from '@/features/account/activity';
import { startTrial } from '@/features/account/useAccount';
import { useSettings } from '@/features/settings/store';
import { writeSyncState } from '../engine';
import { useSync } from '../store';
import { friendlyError } from '../supabase';

let mockRaw: DatabaseSync;
jest.mock('@/db/client', () => {
  const db = {
    getAllAsync: async (sql: string, a: never[] = []) => mockRaw.prepare(sql).all(...a),
    getFirstAsync: async (sql: string, a: never[] = []) => mockRaw.prepare(sql).get(...a) ?? null,
    runAsync: async (sql: string, a: never[] = []) => mockRaw.prepare(sql).run(...a),
  };
  return {
    getDatabase: () => ({
      db: { ...db, withTransactionAsync: (job: () => Promise<void>) => job() },
      deviceId: 'phone',
      clock: { now: () => '1', receive: () => undefined },
    }),
  };
});
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${Math.random()}`, getRandomBytes: (n: number) => Uint8Array.from({ length: n }, () => Math.floor(Math.random() * 256)) }));
jest.mock('expo-notifications', () => ({}));
jest.mock('expo-sharing', () => ({}));
jest.mock('expo-file-system', () => ({ File: class {}, Paths: {} }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.8.0' } } }));
let mockKey: Uint8Array | null = null;
const mockForget = jest.fn(async () => undefined);
jest.mock('@/crypto/familyKey', () => ({ getFamilyKey: async () => mockKey, forgetFamilyKey: () => mockForget() }));

const mockAuth = { getSession: jest.fn(), verifyOtp: jest.fn(), signInWithPassword: jest.fn(), signOut: jest.fn(), onAuthStateChange: jest.fn() };
const mockRpc = jest.fn();
jest.mock('../supabase', () => ({
  ...jest.requireActual<typeof import('../supabase')>('../supabase'),
  syncConfigured: true,
  supabase: () => ({ auth: mockAuth, rpc: mockRpc }),
}));

// The two-minute sync timer would keep the test run alive.
jest.spyOn(globalThis, 'setInterval').mockReturnValue(0 as never);

const nothing = { data: { session: null }, error: null };
const settle = () => new Promise((r) => setTimeout(r, 5));

beforeEach(() => {
  mockRaw = new DatabaseSync(':memory:');
  for (const m of migrations) mockRaw.exec(m);
  useSettings.getState().resetToDefaults();
  useSync.setState({ status: 'signed_out', checked: false, email: null, householdId: null, error: null });
  jest.clearAllMocks();
  mockKey = null;
  mockRpc.mockResolvedValue({ data: null, error: null });
  mockAuth.signOut.mockResolvedValue({ error: null });
});

it('offline with an old sign-in is not signed out', async () => {
  mockAuth.getSession.mockResolvedValue({ data: { session: null }, error: new AuthRetryableFetchError('fetch failed', 0) });
  await useSync.getState().init();
  expect(useSync.getState()).toMatchObject({ status: 'signed_in', checked: true });
  await writeSyncState({ remote_household: 'h1' });
  await useSync.getState().init();
  expect(useSync.getState().status).toBe('on');
});

it('without a sign-in, or with one the server ended, the phone is signed out', async () => {
  mockAuth.getSession.mockResolvedValue(nothing);
  await useSync.getState().init();
  expect(useSync.getState()).toMatchObject({ status: 'signed_out', checked: true });
  mockAuth.getSession.mockResolvedValue({ data: { session: null }, error: new AuthError('Refresh token not found', 400) });
  await useSync.getState().init();
  expect(useSync.getState().status).toBe('signed_out');
});

it('signs in with the code from the email, however it was typed', async () => {
  mockAuth.verifyOtp.mockResolvedValue({ data: { user: { email: 'a@example.com' } }, error: null });
  await useSync.getState().verifyCode(' A@Example.com ', '123 456');
  expect(mockAuth.verifyOtp).toHaveBeenCalledWith({ email: 'a@example.com', token: '123456', type: 'email' });
  expect(useSync.getState()).toMatchObject({ status: 'signed_in', email: 'a@example.com', checked: true });
});

it('a wrong code says so and changes nothing', async () => {
  mockAuth.verifyOtp.mockResolvedValue({ data: { user: null }, error: new AuthError('Token has expired or is invalid', 403) });
  await expect(useSync.getState().verifyCode('a@example.com', '000000')).rejects.toThrow(/link or code didn’t work/);
  expect(useSync.getState().status).toBe('signed_out');
});

it('signs in with a password when the account was given one', async () => {
  mockAuth.signInWithPassword.mockResolvedValueOnce({ data: { user: null }, error: new AuthError('Invalid login credentials', 400) });
  await expect(useSync.getState().signInWithPassword('a@example.com', 'wrong')).rejects.toThrow(/don’t match/);
  expect(useSync.getState().status).toBe('signed_out');
  mockAuth.signInWithPassword.mockResolvedValueOnce({ data: { user: { email: 'a@example.com' } }, error: null });
  await useSync.getState().signInWithPassword(' A@Example.com ', ' as typed ');
  expect(mockAuth.signInWithPassword).toHaveBeenLastCalledWith({ email: 'a@example.com', password: ' as typed ' });
  expect(useSync.getState()).toMatchObject({ status: 'signed_in', email: 'a@example.com' });
});

it('marks an account as in use once a week and once per version, and tries again after a failure', async () => {
  const friday = Date.parse('2026-12-11T10:00:00Z');
  expect(weekStart(friday)).toBe('2026-12-07');
  expect(weekStart(Date.parse('2026-12-13T23:59:00Z'))).toBe('2026-12-07');
  expect(weekStart(Date.parse('2026-12-14T00:00:00Z'))).toBe('2026-12-14');
  mockRpc.mockResolvedValueOnce({ error: { message: 'offline' } });
  await markActive(friday);
  await markActive(friday);
  await markActive(friday + 3_600_000);
  expect(mockRpc).toHaveBeenCalledTimes(2);
  expect(mockRpc).toHaveBeenLastCalledWith('mark_active', { p_version: '0.8.0', p_platform: expect.any(String) });
  await markActive(friday + 7 * 86_400_000);
  expect(mockRpc).toHaveBeenCalledTimes(3);
});

it('deleting the account keeps what is on the phone', async () => {
  useSync.setState({ status: 'on', email: 'a@example.com', checked: true });
  await writeSyncState({ remote_household: 'h1', pull_cursor: '4' });
  mockRaw.exec("INSERT INTO app_setting (key, value) VALUES ('theme', '\"dark\"')");
  await useSync.getState().deleteAccount();
  expect(mockRpc).toHaveBeenCalledWith('delete_my_account');
  expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  expect(mockForget).toHaveBeenCalled();
  expect(useSync.getState()).toMatchObject({ status: 'signed_out', email: null, householdId: null });
  expect(mockRaw.prepare("SELECT value FROM app_setting WHERE key = 'theme'").get()).toEqual({ value: '"dark"' });
});

it('does not pretend the account is gone when the server could not be reached', async () => {
  useSync.setState({ status: 'signed_in', email: 'a@example.com', checked: true });
  mockRpc.mockResolvedValue({ error: new Error('fetch failed') });
  await expect(useSync.getState().deleteAccount()).rejects.toThrow(/No internet/);
  expect(useSync.getState().status).toBe('signed_in');
});

it('the five days start once and do not start again', async () => {
  await startTrial();
  const first = useSettings.getState().trialStartedAt;
  expect(first).toBeTruthy();
  await settle();
  await startTrial();
  expect(useSettings.getState().trialStartedAt).toBe(first);
  await useSettings.getState().load();
  expect(useSettings.getState().trialStartedAt).toBe(first);
});

it('explains sign-in trouble without blaming the parent', () => {
  expect(friendlyError(new Error('Signups not allowed for otp'))).toMatch(/can’t be created/);
  expect(friendlyError(new Error('Email address "a@example.com" cannot be used as it is not authorized'))).toMatch(/on our side/);
  expect(friendlyError(new Error('Error sending confirmation email'))).toMatch(/on our side/);
  expect(friendlyError(new Error('email rate limit exceeded'))).toMatch(/in an hour/);
});

describe('when the shared family ends', () => {
  const family = async (answer: Record<string, unknown>) => {
    mockKey = new Uint8Array(32);
    mockRaw.exec("INSERT INTO household (id, household_id, nickname, created_at, updated_at, hlc, device_id) VALUES ('h1', 'h1', 'Us', 'a', 'a', '1', 'phone')");
    await writeSyncState({ remote_household: 'h1', pull_cursor: '4' });
    useSync.setState({ status: 'on', email: 'a@example.com', checked: true, householdId: 'h1' });
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: { id: 'me' } } }, error: null });
    mockRpc.mockImplementation(async (name: string) => answer[name] ?? { data: null, error: null });
  };
  const families = () => (mockRaw.prepare('SELECT COUNT(*) AS n FROM household').get() as { n: number }).n;
  const calls = () => mockRpc.mock.calls.map((c) => c[0]);

  it('from the other phone: this one stops, says why, and keeps everything', async () => {
    await family({ my_family_state: { data: 'deleted', error: null } });
    await useSync.getState().syncNow();
    expect(useSettings.getState().familyEnded).toBe('deleted');
    expect(useSync.getState()).toMatchObject({ status: 'signed_in', householdId: null });
    expect(families()).toBe(1);
  });

  it('no code is made for a family that is gone', async () => {
    await family({ my_family_state: { data: 'removed', error: null } });
    await expect(useSync.getState().createInvite()).rejects.toThrow(/isn’t shared any more/);
    expect(calls()).not.toContain('create_invite');
  });

  it('a server without this check, or no internet, never ends a family', async () => {
    await family({ my_family_state: { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } } });
    await useSync.getState().syncNow();
    expect(useSettings.getState().familyEnded).toBeNull();
    await family({ my_family_state: { data: null, error: new Error('fetch failed') } }).catch(() => undefined);
    await useSync.getState().syncNow();
    expect(useSettings.getState().familyEnded).toBeNull();
    expect(useSync.getState().status).toBe('on');
  });

  it('deleting this phone’s copy keeps the private journal and the sign-in', async () => {
    await family({});
    mockRaw.exec("INSERT INTO journal_entry (id, household_id, at, created_at, updated_at, hlc, device_id) VALUES ('j', 'h1', '2030-01-01', 'a', 'a', '1', 'phone')");
    await useSync.getState().clearFamilyHere();
    expect(families()).toBe(0);
    expect((mockRaw.prepare('SELECT COUNT(*) AS n FROM journal_entry').get() as { n: number }).n).toBe(1);
    expect(mockForget).toHaveBeenCalled();
    expect(useSync.getState()).toMatchObject({ status: 'signed_in', email: 'a@example.com' });
  });

  it('delete everything goes on when the other parent already deleted the family', async () => {
    await family({ delete_household: { data: null, error: new Error('Not a member of this family') } });
    await useSync.getState().eraseCloud();
    expect(calls()).toEqual(expect.arrayContaining(['delete_household', 'delete_my_account']));
  });

  it('leaving does nothing to this phone when the server says no', async () => {
    await family({ leave_family: { data: null, error: new Error('fetch failed') } });
    useSync.setState({ syncNow: async () => undefined });
    await expect(useSync.getState().leaveFamily()).rejects.toThrow();
    expect(families()).toBe(1);
    expect(useSync.getState().status).toBe('on');
  });
});
