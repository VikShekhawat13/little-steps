/// <reference types="node" />
/** 0.19.0: sessions that end by themselves, and ready-made lists changed before they are added. Real migrations, real SQLite. */
import { DatabaseSync } from 'node:sqlite';

import { checklistPacks } from '@/content/checklists';
import { isCounted, listNotes } from '@/content/listNotes';
import { migrations } from '@/db/migrations';
import { freshDraft, withItem, withoutItem, withQuantity } from '@/features/checklists/draft';
import { packItemInfo } from '@/features/checklists/info';
import { addDraft, addPackAdditions, deleteItem, restoreItem } from '@/features/checklists/repo';
import { getRunningContraction, setContractionLength, toggleContraction } from '@/features/contractions/repo';
import { closeIdleSession, continueSession, finishSession, getSession, keepSession, logMovement, startOrResumeSession } from '@/features/kicks/repo';
import { activeDurationMs, IDLE_MS, idleEnd } from '@/features/kicks/stats';
import { insertRow } from '../write';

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

const MIN = 60_000;
const START = Date.parse('2030-05-10T15:00:00.000Z');
const go = (min: number) => jest.setSystemTime(START + min * MIN);

beforeEach(async () => {
  jest.useFakeTimers({ now: START, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'setInterval'] });
  raw = new DatabaseSync(':memory:');
  for (const m of migrations) raw.exec(m);
  mockCurrent = { db: adapter(raw), deviceId: 'phone', clock: { now: () => String(++tick).padStart(8, '0'), receive: () => undefined } };
  await insertRow('household', 'h1', { nickname: 'Test' }, 'h1');
  await insertRow('pregnancy', 'h1', { due_date: '2030-08-25', status: 'active' }, 'p1');
});
afterEach(() => jest.useRealTimers());

describe('a forgotten kick session', () => {
  it('ends at the last movement, not 15 minutes later', async () => {
    const id = await startOrResumeSession();
    go(5);
    await logMovement({ sessionId: id });
    go(19);
    expect(await closeIdleSession(IDLE_MS)).toBeNull();
    go(20);
    expect(await closeIdleSession(IDLE_MS)).toEqual({ id, what: 'end' });
    const s = (await getSession(id))!;
    expect(Date.parse(s.ended_at!)).toBe(START + 5 * MIN);
    expect(activeDurationMs(s)).toBe(5 * MIN);
  });

  it('without movements it waits for the parent instead of being saved or lost', async () => {
    const id = await startOrResumeSession();
    go(40);
    expect(await closeIdleSession(IDLE_MS)).toEqual({ id, what: 'pause' });
    const s = (await getSession(id))!;
    expect(s.ended_at).toBeNull();
    expect(activeDurationMs(s)).toBe(15 * MIN);
    go(500);
    expect(await closeIdleSession(IDLE_MS)).toBeNull();
  });

  it('"still counting" gives 15 more minutes, and an ended one can go on without the gap', async () => {
    const id = await startOrResumeSession();
    await logMovement({ sessionId: id });
    go(16);
    await keepSession(id);
    go(30);
    expect(await closeIdleSession(IDLE_MS)).toBeNull();
    go(31);
    expect(await closeIdleSession(IDLE_MS)).not.toBeNull();
    go(50);
    const ended = (await getSession(id))!;
    expect(await continueSession(ended)).toBe(true);
    go(52);
    const s = (await getSession(id))!;
    expect(s.ended_at).toBeNull();
    expect(activeDurationMs(s)).toBe(Date.parse(ended.ended_at!) - START + 2 * MIN);
    await finishSession(s);
    await startOrResumeSession();
    expect(await continueSession((await getSession(id))!)).toBe(false);
  });

  it('leaves the other phone’s session alone for six hours', () => {
    const s = { started_at: new Date(START).toISOString(), updated_at: new Date(START).toISOString(), ended_at: null, paused_at: null, paused_ms: 0 };
    const taps = [s.started_at];
    expect(idleEnd(s, taps, START + 60 * MIN, IDLE_MS, false)).toBeNull();
    expect(idleEnd(s, taps, START + 361 * MIN, IDLE_MS, false)).toMatchObject({ what: 'end' });
  });
});

it('a contraction left running gets the length the parent says', async () => {
  await toggleContraction();
  const x = (await getRunningContraction())!;
  go(30);
  await setContractionLength(x, MIN);
  expect(await getRunningContraction()).toBeNull();
  expect(raw.prepare('SELECT ended_at FROM contraction').get()).toEqual({ ended_at: new Date(START + MIN).toISOString() });
});

describe('ready-made lists', () => {
  const texts = () => (raw.prepare('SELECT text FROM checklist_item WHERE deleted_at IS NULL ORDER BY sort').all() as { text: string }[]).map((r) => r.text);

  it('are added the way they were changed, and what was taken off is not offered again', async () => {
    let d = freshDraft('hospital_bag');
    const size = d.items.length;
    const nappies = d.items.find((i) => i.text === 'Newborn nappies')!;
    d = withoutItem(withQuantity(withItem(withItem(d, '  Camera '), ' '), nappies.key, 24), 'p0');
    expect(live('checklist')).toBe(0);
    const id = await addDraft('hospital_bag', d);
    expect(texts()).toHaveLength(size);
    expect(texts()[size - 1]).toBe('Camera');
    expect(count("SELECT quantity AS n FROM checklist_item WHERE text = 'Newborn nappies'")).toBe(24);
    await addPackAdditions({ id, template_ref: 'hospital_bag' });
    expect(texts()).toHaveLength(size);
  });

  it('an item deleted by accident comes back', async () => {
    await addDraft('paperwork', freshDraft('paperwork'));
    const before = texts();
    const { id } = raw.prepare('SELECT id FROM checklist_item LIMIT 1').get() as { id: string };
    await deleteItem(id);
    expect(texts()).toHaveLength(before.length - 1);
    await restoreItem(id);
    expect(texts()).toEqual(before);
  });

  it('have something to know about every item, and no leftover notes', () => {
    const used = new Set<string>();
    for (const p of checklistPacks) {
      p.items.forEach((_, i) => {
        const info = packItemInfo(p.kind, i)!;
        expect([info.name, !!info.note]).toEqual([info.name, true]);
        used.add(info.name);
      });
    }
    for (const name of Object.keys(listNotes)) {
      expect([name, used.has(name)]).toEqual([name, true]);
      expect(listNotes[name].length).toBeLessThanOrEqual(200);
    }
    expect(isCounted('Newborn nappies')).toBe(true);
  });
});
