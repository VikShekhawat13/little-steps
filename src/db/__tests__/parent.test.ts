/// <reference types="node" />
/** New-parent version: real migrations and feature code against a real SQLite database. */
import { DatabaseSync } from 'node:sqlite';

import { migrations } from '@/db/migrations';
import { createFirst } from '@/features/baby/firsts';
import { createGrowth, describeGrowth, looksTyped, toStored, toTyped } from '@/features/baby/growth';
import { createNote, temperatureLooksTyped } from '@/features/baby/notes';
import { createLog, logNow, updateLog } from '@/features/baby/repo';
import { welcomeBaby } from '@/features/baby/welcome';
import { addChild, addPregnancy, createHousehold, getActivePregnancy, listChildren, removeChild, setPregnancyPaused, stageOf } from '@/features/household/repo';
import {
  createPastSession,
  deleteSession,
  finishSession,
  getSession,
  getSessionMovements,
  listMovementTimesSince,
  listSessions,
  logMovement,
  startOrResumeSession,
  updateMovement,
  updateSession,
} from '@/features/kicks/repo';
import { addedTimes } from '@/features/kicks/stats';
import { listScheduleItems } from '@/features/schedules/repo';
import { decimal } from '@/lib/numbers';
import { applyRemoteRow, insertRow, SYNCED_TABLES } from '../write';

type Bind = (string | number | null)[];
let raw: DatabaseSync;
let tick = 0;
let mockCurrent: unknown;
jest.mock('@/db/client', () => ({ getDatabase: () => mockCurrent }));
jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return {
    getRandomBytes: (n: number) => new Uint8Array(crypto.randomBytes(n)),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digestStringAsync: async (_: string, text: string) => crypto.createHash('sha256').update(text).digest('hex'),
  };
});

const adapter = (db: DatabaseSync) => ({
  getFirstAsync: async (sql: string, args: Bind = []) => db.prepare(sql).get(...args) ?? null,
  getAllAsync: async (sql: string, args: Bind = []) => db.prepare(sql).all(...args),
  runAsync: async (sql: string, args: Bind = []) => db.prepare(sql).run(...args),
  withTransactionAsync: async (job: () => Promise<void>) => {
    db.exec('BEGIN');
    try {
      await job();
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  },
});
const connect = () => {
  mockCurrent = { db: adapter(raw), deviceId: 'phone', clock: { now: () => String(++tick).padStart(8, '0'), receive: () => undefined } };
};
const live = (t: string) => (raw.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE deleted_at IS NULL`).get() as { n: number }).n;
const stage = async () => stageOf({ pregnancy: await getActivePregnancy(), children: await listChildren() });

beforeEach(() => {
  raw = new DatabaseSync(':memory:');
  for (const m of migrations) raw.exec(m);
  connect();
});

it('updating from 0.4.0 keeps every entry and reads the cloud copy again', async () => {
  raw = new DatabaseSync(':memory:');
  for (const m of migrations.slice(0, 3)) raw.exec(m);
  connect();
  await insertRow('household', 'h1', { nickname: 'Test' }, 'h1');
  await insertRow('baby_log', 'h1', { child_id: 'c1', kind: 'nappy', at: '2030-01-01T10:00:00.000Z', method: 'dirty', note: 'kept' }, 'log1');
  raw.exec("INSERT INTO sync_state (key, value) VALUES ('pull_cursor', '99')");
  raw.exec(migrations[3]);
  expect(raw.prepare("SELECT note, stool_color FROM baby_log WHERE id = 'log1'").get()).toEqual({ note: 'kept', stool_color: null });
  expect(raw.prepare("SELECT * FROM sync_state WHERE key = 'pull_cursor'").get()).toBeUndefined();
});

it('a family can start with a baby, without a due date', async () => {
  const { childId } = await createHousehold({ nickname: ' Us ', baby: { nickname: 'Mia', birthDate: '2030-01-01' } });
  await welcomeBaby(childId!, 'child-iap', true);
  expect(await getActivePregnancy()).toBeNull();
  expect(await stage()).toBe('parent');
  const { items, subjects } = await listScheduleItems();
  expect(subjects.map((s) => s.name)).toEqual(['Mia']);
  expect(items.length).toBeGreaterThan(5);
  expect(items[0].date).toBe('2030-01-01');
  expect(live('checklist')).toBe(1);
});

it('expecting, paused, shown again, then baby arrives', async () => {
  await createHousehold({ nickname: 'Us', dueDate: '2030-06-01', lmpDate: null });
  expect(await stage()).toBe('pregnant');
  const p = (await getActivePregnancy())!;
  await setPregnancyPaused(p.id, true);
  expect(await stage()).toBe('paused');
  expect((await listScheduleItems()).subjects[0].over).toBe(true);
  await setPregnancyPaused(p.id, false);
  expect(await stage()).toBe('pregnant');
  await setPregnancyPaused(p.id, true);
  await addChild({ nickname: 'Mia', birthDate: '2030-05-20' });
  expect(await stage()).toBe('parent');
  expect((await getActivePregnancy())!.status).toBe('delivered');
});

it('removing the only baby removes everything logged, and a due date can still be added', async () => {
  const { childId } = await createHousehold({ nickname: 'Us', baby: { nickname: 'Mia', birthDate: '2030-01-01' } });
  const id = childId!;
  await welcomeBaby(id, 'child-uip', true);
  await logNow(id, 'feed', 'bottle');
  await createNote({ child_id: id, kind: 'temperature', at: '2030-01-02T08:00:00.000Z', value: 36.8, unit: '°C', minutes: null, note: ' ' });
  await createGrowth({ child_id: id, measured_on: '2030-01-01', weight_g: 3250, length_mm: 505, head_mm: null, note: null });
  await createFirst({ child_id: id, title: ' First smile ', template_ref: 'smile', happened_on: '2030-02-01', note: null });
  expect(raw.prepare('SELECT title FROM milestone').get()).toEqual({ title: 'First smile' });
  expect(raw.prepare('SELECT note, value, unit FROM baby_note').get()).toEqual({ note: null, value: 36.8, unit: '°C' });
  await removeChild(id);
  for (const t of ['child', 'baby_log', 'baby_note', 'growth', 'milestone', 'schedule_item']) expect([t, live(t)]).toEqual([t, 0]);
  expect(await stage()).toBe('none');
  await addPregnancy('2031-01-01');
  expect(await stage()).toBe('pregnant');
});

it('saves nappy details', async () => {
  const { childId } = await createHousehold({ nickname: 'Us', baby: { nickname: 'Mia', birthDate: '2030-01-01' } });
  await createLog({
    child_id: childId!, kind: 'nappy', at: '2030-01-02T08:00:00.000Z', ended_at: null, method: 'dirty', amount_ml: null, name: null, dose: null, note: null,
    stool_color: 'yellow', stool_texture: 'seedy', stool_size: 'small',
  });
  expect(raw.prepare('SELECT stool_color, stool_texture, stool_size FROM baby_log').get()).toEqual({ stool_color: 'yellow', stool_texture: 'seedy', stool_size: 'small' });
});

it('fills in details an older version had skipped, and never goes back to an older edit', async () => {
  const row = { id: 'x1', household_id: 'h1', created_at: 'a', updated_at: 'a', deleted_at: null, device_id: 'other', hlc: '00000005', child_id: 'c', kind: 'nappy', at: '2030-01-01T10:00:00.000Z', method: 'dirty' };
  await applyRemoteRow('baby_log', row); // as stored by the older version, without the new columns
  expect(await applyRemoteRow('baby_log', { ...row, stool_color: 'green' })).toBe(true);
  expect(raw.prepare('SELECT stool_color FROM baby_log').get()).toEqual({ stool_color: 'green' });
  expect(await applyRemoteRow('baby_log', { ...row, hlc: '00000004', stool_color: 'brown' })).toBe(false);
});

it('every synced table exists', () => {
  for (const t of SYNCED_TABLES) expect(() => live(t)).not.toThrow();
});

it('measurements survive typing, saving and showing', () => {
  for (const [typed, key, stored] of [['3.25', 'weight_g', 3250], ['3.456', 'weight_g', 3456], ['50.5', 'length_mm', 505], ['35', 'head_mm', 350]] as const) {
    expect(toStored(Number(typed), key)).toBe(stored);
    expect(toTyped(stored, key)).toBe(typed);
  }
  expect(describeGrowth({ weight_g: 3250, length_mm: null, head_mm: 350 })).toBe('Weight 3.25 kg · Head size 35 cm');
});

it('number fields accept a comma and stop at the allowed places', () => {
  expect([decimal('3,456', 2, 2), decimal('3.', 2, 3), decimal('.5', 2, 1), decimal('12345', 3, 1), decimal('a1.2.3', 3, 2), decimal('', 2, 1)]).toEqual(['3.45', '3.', '0.5', '123', '1.23', '']);
});

it('a weight in grams or a length in inches is caught', () => {
  expect([toStored(3250, 'weight_g'), toStored(50, 'weight_g')].some((v) => looksTyped(v, 'weight_g'))).toBe(false);
  expect(looksTyped(toStored(19.5, 'length_mm'), 'length_mm')).toBe(false);
  expect(looksTyped(650, 'weight_g') && looksTyped(18_000, 'weight_g') && looksTyped(505, 'length_mm') && looksTyped(null, 'head_mm')).toBe(true);
});

it('only a wrong unit or a slip is stopped for temperatures', () => {
  expect(temperatureLooksTyped(37, '°C') && temperatureLooksTyped(40.5, '°C') && temperatureLooksTyped(98.6, '°F')).toBe(true);
  expect(temperatureLooksTyped(98.6, '°C') || temperatureLooksTyped(37, '°F')).toBe(false);
});

describe('kicks added or corrected afterwards', () => {
  const at = (d: number, h: number, m = 0) => new Date(2030, 2, d, h, m).toISOString();
  const felt = { intensity: null, position: null, note: null };
  beforeEach(() => createHousehold({ nickname: 'Us', dueDate: '2030-06-01', lmpDate: null }));

  it('a past session counts in history and on its own day and time of day, without invented taps', async () => {
    const id = await createPastSession({ startedAt: at(3, 15), lengthMs: 30 * 60_000, addedCount: 8, ...felt, note: ' after lunch ' });
    expect((await listSessions())[0]).toMatchObject({ id, movement_count: 8, added_count: 8, movement_times: '', note: 'after lunch', ended_at: at(3, 15, 30) });
    expect(live('movement_event')).toBe(0);
    const times = await listMovementTimesSince('2030-03-03');
    expect(times).toHaveLength(8);
    expect(times.every((t) => t >= at(3, 15) && t <= at(3, 15, 30))).toBe(true);
    expect(await listMovementTimesSince('2030-03-04')).toEqual([]);
  });

  it('correcting the number and the day moves it in every count', async () => {
    const id = await createPastSession({ startedAt: at(3, 15), lengthMs: 0, addedCount: 8, ...felt });
    await updateSession((await getSession(id))!, { startedAt: at(5, 9), lengthMs: 0, addedCount: 12, ...felt, intensity: 'strong' });
    expect((await listSessions())[0]).toMatchObject({ movement_count: 12, started_at: at(5, 9), intensity: 'strong' });
    expect(await listMovementTimesSince('2030-03-04')).toEqual(Array(12).fill(at(5, 9)));
    await deleteSession(id);
    expect(await listMovementTimesSince('2030-03-01')).toEqual([]);
  });

  it('a tapped session keeps its taps: they move with the start, and missed ones are added on top', async () => {
    const id = await startOrResumeSession();
    await logMovement({ sessionId: id });
    await logMovement({ sessionId: id });
    await finishSession((await getSession(id))!);
    const s = (await getSession(id))!;
    const before = (await getSessionMovements(id)).map((m) => Date.parse(m.at));
    const length = Date.parse(s.ended_at!) - Date.parse(s.started_at);
    await updateSession(s, { startedAt: new Date(Date.parse(s.started_at) - 3_600_000).toISOString(), lengthMs: length, addedCount: 3, ...felt });
    expect((await getSessionMovements(id)).map((m) => Date.parse(m.at))).toEqual(before.map((t) => t - 3_600_000));
    expect((await listSessions())[0].movement_count).toBe(5);
  });

  it('a single movement can move to another time', async () => {
    const id = await logMovement({ at: at(3, 10) });
    await updateMovement(id, { at: at(4, 11), type: 'kick', ...felt });
    expect(await listMovementTimesSince('2030-03-01')).toEqual([at(4, 11)]);
  });

  it('a session over midnight counts on both days', () => {
    const days = addedTimes({ started_at: at(3, 23, 30), ended_at: at(4, 0, 30), added_count: 10 }).map((t) => new Date(t).getDate());
    expect(days.filter((d) => d === 3)).toHaveLength(5);
    expect(days.filter((d) => d === 4)).toHaveLength(5);
  });
});

it('a quick nappy can get its real time and details later', async () => {
  const { childId } = await createHousehold({ nickname: 'Us', baby: { nickname: 'Mia', birthDate: '2030-01-01' } });
  const id = await logNow(childId!, 'nappy', 'dirty');
  await updateLog(id, {
    child_id: childId!, kind: 'nappy', at: '2030-01-03T08:00:00.000Z', ended_at: null, method: 'both', amount_ml: null, name: null, dose: null, note: null,
    stool_color: 'green', stool_texture: 'runny', stool_size: 'large',
  });
  expect(live('baby_log')).toBe(1);
  expect(raw.prepare('SELECT at, method, stool_color FROM baby_log').get()).toEqual({ at: '2030-01-03T08:00:00.000Z', method: 'both', stool_color: 'green' });
});
