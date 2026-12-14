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
  return { getDatabase: () => ({ db }) };
});
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${Math.random()}`, getRandomBytes: (n: number) => Uint8Array.from({ length: n }, () => Math.floor(Math.random() * 256)) }));
jest.mock('expo-notifications', () => ({}));
jest.mock('expo-sharing', () => ({}));
jest.mock('expo-file-system', () => ({ File: class {}, Paths: {} }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.8.0' } } }));
const mockForget = jest.fn(async () => undefined);
jest.mock('@/crypto/familyKey', () => ({ getFamilyKey: async () => null, forgetFamilyKey: () => mockForget() }));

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
