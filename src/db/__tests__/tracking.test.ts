/// <reference types="node" />
/** Baby tracking: timers, details later and reminders, with the real migrations and feature code. */
import { DatabaseSync } from 'node:sqlite';

import { migrations } from '@/db/migrations';
import {
  closeDetails,
  createLog,
  deleteLog,
  dropTimer,
  isRunning,
  lastFeedTimes,
  listWaiting,
  logNow,
  longestBefore,
  markAsked,
  medicinesWithReminder,
  resumeTimer,
  startTimer,
  stopTimer,
  updateLog,
  type BabyLog,
  type BabyLogInput,
} from '@/features/baby/repo';
import { createHousehold } from '@/features/household/repo';
import { detailsWelcome, refreshBabyReminders } from '@/features/reminders/babyReminders';
import { useSettings } from '@/features/settings/store';
import { applyRemoteRow } from '../write';

type Bind = (string | number | null)[];
let raw: DatabaseSync;
let tick = 0;
let mockCurrent: unknown;
const mockPlanned: Record<string, { at: Date; url?: string }[]> = {};
jest.mock('@/db/client', () => ({ getDatabase: () => mockCurrent }));
jest.mock('@/lib/notifications', () => ({ replaceReminders: async (kind: string, list: { at: Date }[]) => void (mockPlanned[kind] = list) }));
jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return { getRandomBytes: (n: number) => new Uint8Array(crypto.randomBytes(n)) };
});

const connect = () => {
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
};
const row = (id: string) => raw.prepare('SELECT * FROM baby_log WHERE id = ?').get(id) as unknown as BabyLog;
const blank = { ended_at: null, method: null, amount_ml: null, name: null, dose: null, note: null, stool_color: null, stool_texture: null, stool_size: null };
const log = (x: Partial<BabyLogInput> & Pick<BabyLogInput, 'kind' | 'at'>) => createLog({ ...blank, child_id: baby, ...x });
let baby: string;

/** 10 am on a fixed day, plus minutes. */
const T = (min = 0) => new Date(2031, 2, 4, 10, min);
const setClock = (d: Date) => jest.setSystemTime(d);

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
  setClock(T());
  raw = new DatabaseSync(':memory:');
  for (const m of migrations) raw.exec(m);
  connect();
  useSettings.getState().resetToDefaults();
  baby = (await createHousehold({ nickname: 'Us', baby: { nickname: 'Mia', birthDate: '2031-02-01' } })).childId!;
});
afterEach(() => jest.useRealTimers());

it('updating keeps entries, reads the cloud copy again, and does not ask about old ones', () => {
  const old = new DatabaseSync(':memory:');
  for (const m of migrations.slice(0, 4)) old.exec(m);
  old.exec("INSERT INTO baby_log (id, child_id, kind, at, household_id, created_at, updated_at, hlc, device_id) VALUES ('a', 'c', 'sleep', '2031-01-01', 'h', 'x', 'x', '1', 'p')");
  old.exec("INSERT INTO sync_state (key, value) VALUES ('pull_cursor', '9')");
  old.exec(migrations[4]);
  expect(old.prepare('SELECT timer, details_at FROM baby_log').get()).toEqual({ timer: null, details_at: '2031-01-01' });
  expect(old.prepare("SELECT * FROM sync_state WHERE key = 'pull_cursor'").get()).toBeUndefined();
});

describe('timers', () => {
  it('the other breast ends the first one; play and pumping go on', async () => {
    const tummy = await startTimer(baby, { kind: 'activity', method: 'tummy' });
    const pump = await startTimer(baby, { kind: 'feed', method: 'pump' });
    const left = await startTimer(baby, { kind: 'feed', method: 'breast_left' });
    setClock(T(12));
    const right = await startTimer(baby, { kind: 'feed', method: 'breast_right' });
    expect(row(left.id)).toMatchObject({ ended_at: T(12).toISOString(), timer: null });
    expect([tummy, pump, right].every((x) => isRunning(row(x.id)))).toBe(true);
  });
  it('can be stopped, resumed, or kept without a length', async () => {
    const { id } = await startTimer(baby, { kind: 'feed', method: 'breast_left' });
    await stopTimer(id);
    expect(isRunning(row(id))).toBe(false);
    await resumeTimer(row(id));
    expect(isRunning(row(id))).toBe(true);
    await dropTimer(id);
    expect(row(id)).toMatchObject({ ended_at: null, timer: null });
  });
  it('typing the real length ends it, adding a note does not', async () => {
    const { id } = await startTimer(baby, { kind: 'activity', method: 'tummy' });
    const input = { ...blank, child_id: baby, kind: 'activity' as const, method: 'tummy' as const, at: T().toISOString() };
    await updateLog(id, { ...input, note: 'smiled' });
    expect(isRunning(row(id))).toBe(true);
    await updateLog(id, { ...input, ended_at: T(5).toISOString() });
    expect(row(id).timer).toBeNull();
  });
  it('own activities run side by side under their names', async () => {
    const a = await startTimer(baby, { kind: 'activity', method: 'own', name: 'Singing' });
    const b = await startTimer(baby, { kind: 'activity', method: 'own', name: 'Swing' });
    expect(a.id).not.toBe(b.id);
    expect((await startTimer(baby, { kind: 'activity', method: 'own', name: 'Singing' })).id).toBe(a.id);
  });
  it('knows the longest one before', async () => {
    const first = await log({ kind: 'activity', method: 'tummy', at: T(-60).toISOString(), ended_at: T(-55).toISOString() });
    expect(await longestBefore(row(first))).toBeNull();
    const { id } = await startTimer(baby, { kind: 'activity', method: 'tummy' });
    expect(await longestBefore(row(id))).toBe(5 * 60_000);
  });
});

it('pumping and water are not the last feed', async () => {
  await log({ kind: 'feed', method: 'bottle', at: T(-120).toISOString() });
  await log({ kind: 'feed', method: 'pump', at: T(-60).toISOString() });
  await log({ kind: 'feed', method: 'water', at: T(-30).toISOString() });
  expect(await lastFeedTimes()).toEqual([T(-120).toISOString()]);
});

describe('details later', () => {
  it('waits only for finished one-tap entries of this phone', async () => {
    const tap = await logNow(baby, 'nappy', 'dirty');
    const { id } = await startTimer(baby, { kind: 'sleep', method: null });
    await log({ kind: 'feed', method: 'bottle', at: T().toISOString() });
    await applyRemoteRow('baby_log', { ...row(tap), id: 'other-phone', hlc: '99999999' });
    expect((await listWaiting(new Date())).map((x) => x.id)).toEqual([tap]);
    setClock(T(40));
    await stopTimer(id);
    expect(await listWaiting(new Date())).toEqual([{ id: tap, savedAt: T().toISOString() }, { id, savedAt: T(40).toISOString() }]);
    await closeDetails([tap]);
    await markAsked([id]);
    expect(await listWaiting(new Date())).toEqual([]);
  });

  it('plans one note, drops it when details come, and stops after three without an answer', async () => {
    const s = () => useSettings.getState();
    await logNow(baby, 'nappy', 'wet');
    await refreshBabyReminders();
    expect(mockPlanned['baby-details']).toEqual([]); // off until the parent says yes
    await s().set('detailNotes', true);
    await refreshBabyReminders();
    expect(mockPlanned['baby-details'][0].at).toEqual(T(45));
    for (const x of await listWaiting(new Date())) await closeDetails([x.id]);
    await refreshBabyReminders();
    expect(mockPlanned['baby-details']).toEqual([]);

    for (let d = 0; d < 3; d++) {
      setClock(new Date(2031, 2, 5 + d, 10));
      await logNow(baby, 'nappy', 'wet');
      await refreshBabyReminders();
      expect(mockPlanned['baby-details']).toHaveLength(1);
      setClock(new Date(2031, 2, 5 + d, 11));
      await refreshBabyReminders();
      await refreshBabyReminders();
      expect(s().detailIgnored).toBe(d + 1);
      expect(mockPlanned['baby-details']).toEqual([]); // asked once
    }
    expect(s().detailNotes).toBe(false);
    await detailsWelcome(); // the third note was tapped after all
    expect([s().detailNotes, s().detailIgnored]).toEqual([true, 0]);
  });
});

it('feed and medicine reminders follow what is logged', async () => {
  const s = () => useSettings.getState();
  await s().set('feedReminderMin', 180);
  await log({ kind: 'feed', method: 'bottle', at: T(-60).toISOString() });
  const id = await log({ kind: 'medicine', name: 'Drops', at: T().toISOString() });
  await s().set('medicineReminders', { [id]: 6 });
  await refreshBabyReminders();
  expect(mockPlanned['baby-set'].map((x) => x.at)).toEqual([T(120), T(360)]);
  setClock(T(30));
  await log({ kind: 'medicine', name: 'drops', at: T(30).toISOString() });
  expect((await medicinesWithReminder({ [id]: 6 }))[0].again).toBe(true);
  await refreshBabyReminders();
  expect(mockPlanned['baby-set'].map((x) => x.at)).toEqual([T(120)]);
  expect(s().medicineReminders).toEqual({});
  await deleteLog(id);
  expect(await medicinesWithReminder({ [id]: 6 })).toEqual([]);
});

it('kinds from a newer app are kept but not shown', async () => {
  const id = await logNow(baby, 'nappy', 'wet');
  await applyRemoteRow('baby_log', { ...row(id), id: 'new', kind: 'something_new', hlc: '99999999' });
  raw.exec("INSERT INTO detail_wait (log_id, saved_at) VALUES ('new', '2031-03-04T10:00:00.000Z')");
  expect((await listWaiting(new Date())).map((x) => x.id)).toEqual([id]);
  expect(row('new').kind).toBe('something_new');
});
