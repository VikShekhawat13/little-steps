/// <reference types="node" />
/** 0.19.0: a parent's own entries and who sees them, baby mode and back, and news held from the family circle. */
import { DatabaseSync } from 'node:sqlite';

import { migrations } from '@/db/migrations';
import { getCircleSetting, holdArrivalNews, loadCircleSource, setCircleShare } from '@/features/circle/repo';
import { buildCircleItems } from '@/features/circle/items';
import { addChild, createHousehold, getActivePregnancy, listChildren, setPregnancyPaused, stageOf, switchBackToPregnancy, switchToBabyAgain } from '@/features/household/repo';
import { addEntry, deleteEntry } from '@/features/journal/repo';
import { addMe, deleteMe, setMeShared, updateMe } from '@/features/me/repo';
import { chooseRole, continueAs, myId } from '@/features/people/repo';
import { useSettings } from '@/features/settings/store';
import { clearSyncedData, insertRow } from '../write';

jest.mock('@/sync/supabase', () => ({ supabase: null, friendlyError: (e: unknown) => String(e) }));
jest.mock('@/features/notify/alerts', () => ({ sendAlertsSoon: () => undefined }));
jest.mock('../../features/circle/blessings', () => ({ pullBlessings: async () => undefined }));

type Bind = (string | number | null)[];
let raw: DatabaseSync;
let tick = 0;
let mockCurrent: unknown;
jest.mock('@/db/client', () => ({ getDatabase: () => mockCurrent }));
jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return { getRandomBytes: (n: number) => new Uint8Array(crypto.randomBytes(n)) };
});

const all = <T>(sql: string) => raw.prepare(sql).all() as T[];
const logged = (table: string) => all(`SELECT 1 FROM change_log WHERE table_name = '${table}'`).length;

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
  await createHousehold({ nickname: 'Us', dueDate: '2031-06-01', lmpDate: null });
});


const shared = () => all<{ id: string; kind: string; value: number | null; detail: string | null }>('SELECT id, kind, value, detail FROM parent_entry WHERE deleted_at IS NULL ORDER BY kind');
const at = '2031-01-05T09:00:00.000Z';
const stage = async () => stageOf({ pregnancy: await getActivePregnancy(), children: await listChildren() });

describe("a parent's own entries", () => {
  it('stay on this phone until a kind is shared', async () => {
    await addMe({ kind: 'weight', at, value: 60500, detail: null });
    await addEntry(4, 'Only for me');
    expect(shared()).toEqual([]);
    expect(logged('my_entry') + logged('journal_entry') + logged('parent_entry')).toBe(0);
  });

  it('share one kind with everything noted so far, follow changes, and stop cleanly', async () => {
    const id = await addMe({ kind: 'sleep', at, value: 400, detail: null });
    await addMe({ kind: 'weight', at, value: 60500, detail: null });
    await setMeShared('sleep', true);
    expect(shared()).toEqual([{ id, kind: 'sleep', value: 400, detail: null }]);
    await updateMe(id, { kind: 'sleep', at, value: 420, detail: null });
    const second = await addMe({ kind: 'sleep', at, value: 60, detail: null });
    expect(shared().map((r) => r.value).sort()).toEqual([420, 60]);
    await deleteMe(second);
    expect(shared()).toHaveLength(1);

    await setMeShared('sleep', false);
    expect(shared()).toEqual([]);
    expect(all<{ value: number | null }>('SELECT value FROM parent_entry').every((r) => r.value === null)).toBe(true);
    expect(all('SELECT 1 FROM my_entry WHERE deleted_at IS NULL')).toHaveLength(2);

    await setMeShared('sleep', true);
    expect(shared()).toEqual([{ id, kind: 'sleep', value: 420, detail: null }]);
  });

  it('share the face of a mood, never the words', async () => {
    await setMeShared('mood', true);
    await addEntry(2, 'A secret sentence');
    await addEntry(null, 'Words without a face');
    expect(shared()).toMatchObject([{ kind: 'mood', value: 2, detail: null }]);
    expect(JSON.stringify(all('SELECT * FROM parent_entry')) + JSON.stringify(all('SELECT * FROM change_log'))).not.toContain('secret');
    await deleteEntry(shared()[0].id);
    expect(shared()).toEqual([]);
  });

  it('come back on a new phone when they were shared', async () => {
    await chooseRole('mom');
    const me = { id: await myId(), role: 'mom' };
    await setMeShared('water', true);
    await addMe({ kind: 'water', at, value: 3, detail: null });
    raw.exec('DELETE FROM my_entry');
    useSettings.getState().resetToDefaults();
    await continueAs(me as Parameters<typeof continueAs>[0]);
    expect(all('SELECT kind, value FROM my_entry')).toEqual([{ kind: 'water', value: 3 }]);
    expect(useSettings.getState().meShare).toEqual(['water']);
  });

  it('are not touched when the shared family data is cleared', async () => {
    await setMeShared('water', true);
    await addMe({ kind: 'water', at, value: 3, detail: null });
    await clearSyncedData();
    expect(shared()).toEqual([]);
    expect(all('SELECT 1 FROM my_entry')).toHaveLength(1);
  });
});

describe('baby mode', () => {
  it('can be switched back and on again without losing anything', async () => {
    const id = await addChild({ nickname: 'Mini', birthDate: '2031-05-20' } as Parameters<typeof addChild>[0]);
    await insertRow('baby_log', (await all<{ id: string }>('SELECT id FROM household'))[0].id, { child_id: id, kind: 'feed', at });
    expect(await stage()).toBe('parent');
    await switchBackToPregnancy();
    expect(await stage()).toBe('pregnant');
    await setPregnancyPaused((await getActivePregnancy())!.id, true);
    expect(await stage()).toBe('paused');
    await setPregnancyPaused((await getActivePregnancy())!.id, false);
    await switchToBabyAgain();
    expect(await stage()).toBe('parent');
    expect((await listChildren()).map((c) => c.id)).toEqual([id]);
    expect(all('SELECT 1 FROM baby_log WHERE deleted_at IS NULL')).toHaveLength(1);
  });
});

describe('telling the family circle', () => {
  const circle = async () => {
    const household = all<{ id: string }>('SELECT id FROM household')[0].id;
    const s = (await getCircleSetting(household))!;
    return buildCircleItems(await loadCircleSource(), s.share, Date.parse('2031-05-21T09:00:00Z'), s.held);
  };

  it('waits when the parents say later, even if they share more meanwhile', async () => {
    const household = all<{ id: string }>('SELECT id FROM household')[0].id;
    await setCircleShare(household, { firsts: true, growth: true, vaccines: true, visits: true, letters: true });
    await holdArrivalNews(household, true);
    const id = await addChild({ nickname: 'Mini', birthDate: '2031-05-20' } as Parameters<typeof addChild>[0]);
    await insertRow('milestone', household, { child_id: id, title: 'First yawn', happened_on: '2031-05-20' });
    await insertRow('appointment', household, { kind: 'baby', title: 'Check', starts_at: '2031-06-01T10:00:00.000Z' });
    await insertRow('letter', household, { author: 'a', at: '2031-05-21T08:00:00.000Z', body: 'You are here' });
    await setCircleShare(household, { bag: true });
    const held = await circle();
    expect(held[0].data).toMatchObject({ stage: 'expecting' });
    expect(JSON.stringify(held)).not.toMatch(/Mini|yawn|You are here|"baby"/);

    await holdArrivalNews(household, false);
    const told = JSON.stringify(await circle());
    expect(told).toContain('Mini');
    expect(told).toContain('You are here');
  });

  it('shows the pregnancy again after switching back', async () => {
    const household = all<{ id: string }>('SELECT id FROM household')[0].id;
    await setCircleShare(household, {});
    await addChild({ nickname: 'Mini', birthDate: '2031-05-20' } as Parameters<typeof addChild>[0]);
    await switchBackToPregnancy();
    expect(JSON.stringify(await circle())).not.toContain('Mini');
  });
});
