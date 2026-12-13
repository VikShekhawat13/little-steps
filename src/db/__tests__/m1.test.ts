/// <reference types="node" />
/** Runs the real migrations and feature code against a real SQLite database. */
import { DatabaseSync } from 'node:sqlite';

import { checklistPacks } from '@/content/checklists';
import { schedulePacks } from '@/content/schedules';
import { migrations } from '@/db/migrations';
import { addQuestion, createAppointment, deleteAppointment, listAppointments } from '@/features/appointments/repo';
import { logNow, startTimer, stopTimer } from '@/features/baby/repo';
import { addPack, addPackAdditions, buyingGuideFor, deleteList, listItemsDueBy } from '@/features/checklists/repo';
import { getRunningContraction, toggleContraction } from '@/features/contractions/repo';
import { addChild, getActivePregnancy, listChildren, removeChild } from '@/features/household/repo';
import { addEntry } from '@/features/journal/repo';
import { addSchedulePack, createScheduleItem, listScheduleItems, removeSchedulePack, setScheduleStatus } from '@/features/schedules/repo';
import { insertRow, softDeleteRow, updateRow } from '../write';

type Bind = (string | number | null)[];
let raw: DatabaseSync;

function adapter(db: DatabaseSync) {
  return {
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
  };
}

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

const count = (sql: string, ...args: Bind) => (raw.prepare(sql).get(...args) as { n: number }).n;
const live = (table: string) => count(`SELECT COUNT(*) AS n FROM ${table} WHERE deleted_at IS NULL`);

beforeEach(async () => {
  raw = new DatabaseSync(':memory:');
  // The phone already has versions 1 and 2, with sync set up and some data downloaded.
  raw.exec(migrations[0]);
  raw.exec(migrations[1]);
  raw.exec("INSERT INTO sync_state (key, value) VALUES ('pull_cursor', '41'), ('remote_household', 'h1')");
  mockCurrent = { db: adapter(raw), deviceId: 'phone', clock: { now: () => String(++tick).padStart(8, '0'), receive: () => undefined } };
  await insertRow('household', 'h1', { nickname: 'Test' }, 'h1');
  await insertRow('pregnancy', 'h1', { due_date: '2030-06-01', lmp_date: null, status: 'active' }, 'p1');
  for (const m of migrations.slice(2)) raw.exec(m);
});

it('upgrading keeps the data and starts the download again, so no skipped record is missed', () => {
  expect(live('pregnancy')).toBe(1);
  expect(count("SELECT COUNT(*) AS n FROM sync_state WHERE key = 'pull_cursor'")).toBe(0);
  expect(count("SELECT COUNT(*) AS n FROM sync_state WHERE key = 'remote_household'")).toBe(1);
});

it('one button starts and ends a contraction', async () => {
  expect(await toggleContraction()).toBe('started');
  expect(await getRunningContraction()).not.toBeNull();
  expect(await toggleContraction()).toBe('ended');
  expect(await getRunningContraction()).toBeNull();
  expect(live('contraction')).toBe(1);
});

it('deletes a visit together with its questions', async () => {
  const id = await createAppointment({ starts_at: '2030-01-01T10:00:00.000Z', kind: 'checkup', title: ' Check-up ', place: ' ', note: null, reminder_minutes: 60 });
  await addQuestion(id, 'Can we visit the ward?');
  const [visit] = await listAppointments();
  expect(visit).toMatchObject({ title: 'Check-up', place: null, open_questions: 1 });
  await deleteAppointment(id);
  expect(live('appointment') + live('appointment_question')).toBe(0);
});

it('adding a ready-made list twice gives one list, and ticks survive', async () => {
  const id = await addPack('hospital_bag');
  const size = checklistPacks.find((p) => p.kind === 'hospital_bag')!.items.length;
  const first = raw.prepare('SELECT id FROM checklist_item LIMIT 1').get() as { id: string };
  await updateRow('checklist_item', first.id, { done: 1 });
  expect(await addPack('hospital_bag')).toBe(id);
  expect(live('checklist')).toBe(1);
  expect(live('checklist_item')).toBe(size);
  expect(count('SELECT COUNT(*) AS n FROM checklist_item WHERE done = 1')).toBe(1);

  await deleteList(id);
  expect(live('checklist') + live('checklist_item')).toBe(0);
  await addPack('hospital_bag');
  expect(live('checklist_item')).toBe(size);
  expect(count('SELECT COUNT(*) AS n FROM checklist_item WHERE done = 1')).toBe(0);
});

it('finds unfinished items due soon', async () => {
  await addPack('paperwork');
  const [a, b] = raw.prepare('SELECT id FROM checklist_item ORDER BY sort LIMIT 2').all() as { id: string }[];
  await updateRow('checklist_item', a.id, { due_date: '2030-01-05' });
  await updateRow('checklist_item', b.id, { due_date: '2030-03-05' });
  expect((await listItemsDueBy('2030-01-15')).map((i) => i.id)).toEqual([a.id]);
});

it('vaccine dates follow a corrected due date, but a date you picked stays', async () => {
  const pack = schedulePacks.find((p) => p.id === 'preg-vaccines')!;
  await addSchedulePack(pack, 'p1');
  const find = async (ref: string) => (await listScheduleItems()).items.find((i) => i.template_ref === `preg-vaccines:${ref}`)!;
  expect((await find('tdap')).date).toBe('2030-03-02'); // 27 weeks after 25 Aug 2029
  await updateRow('schedule_item', (await find('td1')).id, { due_date: '2030-01-10' });
  await updateRow('pregnancy', 'p1', { due_date: '2030-06-08' });
  expect((await find('tdap')).date).toBe('2030-03-09');
  expect((await find('td1')).date).toBe('2030-01-10');
});

it('removing a ready-made vaccine list keeps what the parents added', async () => {
  const pack = schedulePacks.find((p) => p.id === 'preg-tests')!;
  await addSchedulePack(pack, 'p1');
  const { subjects } = await listScheduleItems();
  await createScheduleItem(subjects[0], { name: 'Dentist', kind: 'test', due_date: null, status: 'planned', done_date: '2030-01-01', note: '' });
  await removeSchedulePack(pack.id, 'p1');
  const { items } = await listScheduleItems();
  expect(items.map((i) => i.name)).toEqual(['Dentist']);
  expect(items[0].done_date).toBeNull(); // not done, so no date
  await setScheduleStatus(items[0].id, 'done', '2030-02-02');
  expect((await listScheduleItems()).items[0]).toMatchObject({ status: 'done', done_date: '2030-02-02' });
});

it('birth switches to baby mode, works for twins, and can be undone', async () => {
  const first = await addChild({ nickname: 'Pip', birthDate: '2030-05-30' });
  const second = await addChild({ nickname: 'Squeak', birthDate: '2030-05-30' });
  expect(await listChildren()).toHaveLength(2);
  expect(await getActivePregnancy()).toMatchObject({ id: 'p1', status: 'delivered' });

  await logNow(first, 'feed', 'breast_left');
  await logNow(second, 'nappy', 'wet');
  await addSchedulePack(schedulePacks.find((p) => p.id === 'child-uip')!, first);
  expect((await listScheduleItems()).items.find((i) => i.template_ref === 'child-uip:penta1')!.date).toBe('2030-07-11');

  await removeChild(first);
  expect(live('baby_log')).toBe(1);
  expect(live('schedule_item')).toBe(0);
  expect(await getActivePregnancy()).toMatchObject({ status: 'delivered' });
  await removeChild(second);
  expect(await getActivePregnancy()).toMatchObject({ status: 'active' });
});

it('sleep starts and stops per baby', async () => {
  const id = await addChild({ nickname: 'Pip', birthDate: '2030-05-30' });
  const sleep = await startTimer(id, { kind: 'sleep', method: null });
  expect(await startTimer(id, { kind: 'sleep', method: null })).toEqual({ id: sleep.id, started: false });
  await stopTimer(sleep.id);
  expect(count('SELECT COUNT(*) AS n FROM baby_log WHERE ended_at IS NOT NULL')).toBe(1);
});

it('the mood journal is never queued for upload', async () => {
  const before = count('SELECT COUNT(*) AS n FROM change_log');
  await addEntry(3, 'Tired but fine');
  const row = raw.prepare('SELECT id FROM journal_entry').get() as { id: string };
  await updateRow('journal_entry', row.id, { mood: 4 });
  await softDeleteRow('journal_entry', row.id);
  expect(count('SELECT COUNT(*) AS n FROM change_log')).toBe(before);
});

it('offers items a new version added, but never ones the family deleted', async () => {
  const id = await addPack('baby_essentials');
  const size = live('checklist_item');
  const rows = raw.prepare('SELECT id, sort FROM checklist_item ORDER BY sort').all() as { id: string; sort: number }[];
  // As if the list was copied by an older version that ended two items earlier.
  for (const r of rows.slice(-2)) raw.prepare('DELETE FROM checklist_item WHERE id = ?').run(r.id);
  await softDeleteRow('checklist_item', rows[0].id);
  await updateRow('checklist_item', rows[1].id, { text: 'Renamed', done: 1 });

  await addPackAdditions({ id, template_ref: 'baby_essentials' });
  expect(live('checklist_item')).toBe(size - 1);
  expect(count("SELECT COUNT(*) AS n FROM checklist_item WHERE text = 'Renamed' AND done = 1")).toBe(1);
  expect(buyingGuideFor(rows[1], 'baby_essentials')?.name).toBe('Sleepsuits');
  expect(buyingGuideFor({ sort: Date.now() }, 'baby_essentials')).toBeNull();
});
