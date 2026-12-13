/// <reference types="node" />
/** Roles, names, letters and people to call, with the real migrations and feature code. */
import { DatabaseSync } from 'node:sqlite';

import { migrations } from '@/db/migrations';
import { createHousehold } from '@/features/household/repo';
import { deleteLetter, saveLetter, type Letter } from '@/features/letters/repo';
import { answerForDrag, MAYBE_DAYS, nameLists } from '@/features/names/names';
import { answerName, editName, listNames, removeName, suggestName } from '@/features/names/repo';
import { addPartner, chooseRole, continueAs, forgetRole, listPeople, myId } from '@/features/people/repo';
import { otherRole, roleLabel } from '@/features/people/roles';
import { addContact, dialable } from '@/features/ready/repo';
import { useSettings } from '@/features/settings/store';
import { applyRemoteRow } from '../write';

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

it('updating from 0.9.0 reads the cloud copy again', () => {
  const old = new DatabaseSync(':memory:');
  for (const m of migrations.slice(0, 5)) old.exec(m);
  old.exec("INSERT INTO sync_state (key, value) VALUES ('pull_cursor', '9')");
  old.exec(migrations[5]);
  expect(old.prepare("SELECT * FROM sync_state WHERE key = 'pull_cursor'").get()).toBeUndefined();
});

describe('roles', () => {
  it('become mom, dad or parent after the birth', () => {
    expect([roleLabel('mom', true), roleLabel('dad', false), roleLabel(null, true), roleLabel('from-a-newer-app', false)]).toEqual(['Mom-to-be', 'Dad', 'Parent-to-be', 'Parent']);
    expect([otherRole('mom'), otherRole('dad'), otherRole(null)]).toEqual(['dad', 'mom', 'parent']);
  });
  it('can be changed, and stay one person', async () => {
    await chooseRole('dad');
    await chooseRole('parent');
    expect(await listPeople()).toEqual([{ id: await myId(), role: 'parent' }]);
  });
  it('asks when the role is taken: two moms stay two people', async () => {
    const other = await addPartner('mom');
    expect(await chooseRole('mom')).toEqual({ id: other, role: 'mom' });
    expect(useSettings.getState().roleAsked).toBe(false);
    await chooseRole('mom', true);
    expect(await listPeople()).toHaveLength(2);
  });
  it('a parent on a new phone keeps their names and letters', async () => {
    const earlier = await addPartner('dad');
    const before = await myId();
    await suggestName(before, 'Tara', '');
    await saveLetter(null, 'Hello', false);
    await continueAs({ id: earlier, role: 'dad' });
    expect((await listNames())[0].suggested_by).toBe(earlier);
    expect(all<{ author: string }>('SELECT author FROM my_letter')[0].author).toBe(earlier);
    expect(await listPeople()).toHaveLength(1);
  });
  it('is asked again after joining another family', async () => {
    await chooseRole('dad');
    await forgetRole();
    expect(useSettings.getState()).toMatchObject({ personId: null, role: null, roleAsked: false, namesSeen: [] });
  });
});

describe('names', () => {
  const lists = async (viewer: string, now = Date.now()) => {
    const l = nameLists(await listNames(), viewer, now);
    return Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.map((r) => r.name)]));
  };
  const empty = { deck: [], agreed: [], maybe: [], waiting: [], passed: [] };
  const find = async (name: string) => (await listNames()).find((r) => r.name === name)!;

  it('only the other parent gets a card', async () => {
    expect(await suggestName('a', '  Tara ', 'star')).toBe('sent');
    expect(await lists('a')).toEqual({ ...empty, waiting: ['Tara'] });
    expect(await lists('b')).toEqual({ ...empty, deck: ['Tara'] });
  });
  it('every answer lands in its own list, for both, and can be changed', async () => {
    await suggestName('a', 'Tara', '');
    for (const [answer, list] of [['love', 'agreed'], ['maybe', 'maybe'], ['no', 'passed']] as const) {
      await answerName(await find('Tara'), answer, 'b');
      expect(await lists('a')).toEqual({ ...empty, [list]: ['Tara'] });
      expect(await lists('b')).toEqual({ ...empty, [list]: ['Tara'] });
    }
    await answerName(await find('Tara'), null, 'b');
    expect(await lists('b')).toEqual({ ...empty, deck: ['Tara'] });
  });
  it('a maybe comes back after a week, only for the one who answers', async () => {
    await suggestName('a', 'Tara', '');
    await answerName(await find('Tara'), 'maybe', 'b');
    const later = Date.now() + MAYBE_DAYS * 86_400_000 + 1000;
    expect((await lists('b', later)).deck).toEqual(['Tara']);
    expect((await lists('a', later)).maybe).toEqual(['Tara']);
  });
  it('suggesting a name the other one suggested is a match, in any spelling', async () => {
    await suggestName('a', 'Tara', '');
    expect(await suggestName('a', 'tara', '')).toBe('already');
    expect(await suggestName('b', 'TARA', '')).toBe('match');
    expect((await lists('a')).agreed).toEqual(['Tara']);
    expect(await suggestName('b', 'Tara', '')).toBe('already');
  });
  it('the same name from both phones while offline is one match, and changes as one', async () => {
    await suggestName('a', 'Tara', '');
    const mine = all<Record<string, string | number | null>>('SELECT * FROM baby_name')[0];
    await applyRemoteRow('baby_name', { ...mine, id: 'other-phone', suggested_by: 'b', hlc: '99999999' });
    expect((await lists('a')).agreed).toHaveLength(1);
    await answerName({ name: 'Tara' }, 'no', 'a');
    expect(await lists('b')).toEqual({ ...empty, passed: ['Tara'] });
    await removeName({ name: 'Tara' });
    expect(await listNames()).toEqual([]);
  });
  it('a new spelling is a new question, a new reason is not', async () => {
    await suggestName('a', 'Tara', '');
    await suggestName('a', 'Mira', '');
    await answerName(await find('Tara'), 'love', 'b');
    await editName(await find('Tara'), 'Tara', 'It means star');
    expect(await find('Tara')).toMatchObject({ answer: 'love', reason: 'It means star' });
    expect(await editName(await find('Tara'), 'mira', '')).toBe('already');
    await editName(await find('Tara'), 'Tarini', '');
    expect(await find('Tarini')).toMatchObject({ answer: null, answered_at: null });
  });
  it('swipes: right love, up maybe, left no, short ones nothing', () => {
    expect([answerForDrag(120, 10), answerForDrag(20, -130), answerForDrag(-120, -40), answerForDrag(40, -40), answerForDrag(0, 300)]).toEqual(['love', 'maybe', 'no', null, null]);
  });
});

describe('letters', () => {
  const letters = (table: string) => all<Letter>(`SELECT id, at, author, body, ${table === 'letter' ? 1 : 0} AS shared FROM ${table} WHERE deleted_at IS NULL`);

  it('one kept private never enters the sync queue', async () => {
    await saveLetter(null, ' Hello ', false);
    expect(letters('my_letter')[0].body).toBe('Hello');
    expect(logged('my_letter') + logged('letter')).toBe(0);
  });
  it('can be shared and taken back, keeping its date and clearing the words that were shared', async () => {
    await saveLetter(null, 'Hello', false);
    const first = letters('my_letter')[0];
    await saveLetter(first, 'Hello you', true);
    expect(letters('my_letter')).toEqual([]);
    expect(letters('letter')[0]).toMatchObject({ body: 'Hello you', at: first.at });
    await saveLetter(letters('letter')[0], 'Hello you', false);
    expect(letters('letter')).toEqual([]);
    expect(all('SELECT body FROM letter')).toEqual([{ body: '' }]);
    await deleteLetter(letters('my_letter')[0]);
    expect(all("SELECT 1 FROM my_letter WHERE body <> ''")).toEqual([]);
  });
});

it('people to call: only numbers a dialler understands', async () => {
  expect(['+91 98765-43210', '(011) 2345 678', '112', '12', 'call me', '*#06#'].map(dialable)).toEqual(['+919876543210', '0112345678', '112', null, null, null]);
  await addContact({ kind: 'hospital', label: ' City ', phone: ' 112 ' });
  expect(all('SELECT kind, label, phone FROM birth_contact')).toEqual([{ kind: 'hospital', label: 'City', phone: '112' }]);
  expect(logged('birth_contact')).toBe(1);
});
