/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';

import { migrations } from '@/db/migrations';
import { useSettings } from '@/features/settings/store';
import { allowedProps, buildBatch, screenName, timeBand } from '../events';

let mockRaw: DatabaseSync;
jest.mock('@/db/client', () => ({
  getDatabase: () => ({
    db: {
      getAllAsync: async (sql: string, a: never[] = []) => mockRaw.prepare(sql).all(...a),
      getFirstAsync: async (sql: string, a: never[] = []) => mockRaw.prepare(sql).get(...a) ?? null,
      runAsync: async (sql: string, a: never[] = []) => mockRaw.prepare(sql).run(...a),
    },
  }),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${Math.random()}`, getRandomBytes: (n: number) => Uint8Array.from({ length: n }, () => Math.floor(Math.random() * 256)) }));
jest.mock('expo-notifications', () => ({}));
jest.mock('expo-sharing', () => ({}));
jest.mock('expo-file-system', () => ({ File: class {}, Paths: {} }));

process.env.EXPO_PUBLIC_POSTHOG_KEY = 'phc_test';
// eslint-disable-next-line @typescript-eslint/no-require-imports -- the key is read when the module loads
const usage = require('../usage') as typeof import('../usage');

const waiting = () => (mockRaw.prepare('SELECT COUNT(*) AS n FROM usage_event').get() as { n: number }).n;
const settle = () => new Promise((r) => setImmediate(r));
const send = jest.fn();

beforeEach(() => {
  mockRaw = new DatabaseSync(':memory:');
  for (const m of migrations) mockRaw.exec(m);
  useSettings.getState().resetToDefaults();
  send.mockReset().mockResolvedValue({ ok: true, status: 200 });
  globalThis.fetch = send;
});
afterEach(async () => {
  await usage.flushUsage();
});

it('keeps and sends nothing until a parent turns it on', async () => {
  usage.track('app_opened');
  await settle();
  await usage.flushUsage();
  expect(waiting()).toBe(0);
  expect(send).not.toHaveBeenCalled();
});

it('sends only the event, a random id, the version and the platform', async () => {
  await usage.setUsageStats(true);
  usage.track('screen_viewed', { screen: 'lists' });
  await settle();
  await usage.flushUsage();
  const body = JSON.parse(send.mock.calls[0][1].body);
  expect(send.mock.calls[0][0]).toBe('https://eu.i.posthog.com/batch/');
  expect(body.batch).toHaveLength(1);
  expect(Object.keys(body.batch[0]).sort()).toEqual(['distinct_id', 'event', 'properties', 'timestamp']);
  expect(Object.keys(body.batch[0].properties).sort()).toEqual(['$geoip_disable', '$process_person_profile', 'account', 'app_version', 'distinct_id', 'plan', 'platform', 'screen']);
  expect(body.batch[0].properties).toMatchObject({ $process_person_profile: false, $geoip_disable: true, screen: 'lists' });
  expect(waiting()).toBe(0);
});

it('waits offline and during server trouble, but drops a refused batch', async () => {
  await usage.setUsageStats(true);
  usage.track('app_opened');
  await settle();
  send.mockRejectedValueOnce(new Error('offline'));
  await usage.flushUsage();
  expect(waiting()).toBe(1);
  send.mockResolvedValueOnce({ ok: false, status: 503 });
  await usage.flushUsage();
  expect(waiting()).toBe(1);
  send.mockResolvedValueOnce({ ok: false, status: 401 });
  await usage.flushUsage();
  expect(waiting()).toBe(0);
});

it('turning it off forgets the id and what was waiting; turning it on again makes a new id', async () => {
  await usage.setUsageStats(true);
  const first = useSettings.getState().usageId;
  usage.track('app_opened');
  await settle();
  await usage.setUsageStats(false);
  expect(useSettings.getState().usageId).toBeNull();
  expect(waiting()).toBe(0);
  expect((mockRaw.prepare('SELECT COUNT(*) AS n FROM consent_record WHERE withdrawn_at IS NOT NULL').get() as { n: number }).n).toBe(1);
  await usage.setUsageStats(true);
  expect(useSettings.getState().usageId).not.toBe(first);
});

it('drops unknown events, unknown details and anything that looks like typed text', () => {
  expect(allowedProps('baby_feed', { ml: 60 })).toBeNull();
  expect(allowedProps('toString', {})).toBeNull();
  expect(allowedProps('screen_viewed', { screen: 'today', nickname: 'x', due: '2030-01-01' })).toEqual({ screen: 'today' });
  expect(allowedProps('screen_viewed', { screen: 'Our baby Mia' })).toEqual({});
  // A feature's action must belong to it, and values come from fixed lists only.
  expect(allowedProps('feature_used', { feature: 'kicks', action: 'started' })).toEqual({ feature: 'kicks', action: 'started' });
  expect(allowedProps('feature_used', { feature: 'kicks', action: 'feed' })).toEqual({});
  expect(allowedProps('screen_left', { screen: 'kick_counter', time: '42s' })).toEqual({ screen: 'kick_counter' });
});

it('names screens without ids, and rounds times into bands', () => {
  expect(screenName('/')).toBe('today');
  expect(screenName('/kick/session')).toBe('kick_counter');
  expect(screenName('/kick/0193abcd')).toBe('kick_session');
  expect(screenName('/care/something-new')).toBe('other');
  expect(timeBand(5_000)).toBe('under_10s');
  expect(timeBand(90_000)).toBe('s30_2m');
  expect(timeBand(3_600_000)).toBe('over_10m');
});

it('turns off statistics agreed under an earlier wording', async () => {
  await usage.setUsageStats(true);
  mockRaw.prepare("UPDATE consent_record SET notice_version = 'usage-2026-12-12'").run();
  await usage.checkUsageConsent();
  expect(useSettings.getState().usageStats).toBe(false);
});

it('builds an anonymous batch', () => {
  const b = buildBatch([{ name: 'app_opened', props_json: '{}', at: '2030-01-01T00:00:00.000Z' }], { key: 'k', installId: 'i', version: '1', platform: 'android' });
  expect(b.batch[0].properties.$process_person_profile).toBe(false);
});
