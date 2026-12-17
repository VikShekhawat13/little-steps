import { blessingTitle, readBlessing, unseen, BLESSING_MAX } from '../blessings';

// jest.mock calls are moved above the import by Jest.
jest.mock('@/db/client', () => ({}));
jest.mock('@/db/events', () => ({ dbEvents: { emit: jest.fn() } }));
jest.mock('@/features/settings/store', () => ({ useSettings: { getState: () => ({}) } }));
jest.mock('@/sync/supabase', () => ({ supabase: jest.fn(), friendlyError: String }));
jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(n) }));

const from = { relation: 'nani', name: 'Sushila' };

test('a heart and a note are read; anything odd is dropped', () => {
  expect(readBlessing('a', { type: 'heart', at: '2027-01-01T10:00:00Z', from })).toMatchObject({ type: 'heart', body: null });
  expect(readBlessing('b', { type: 'note', body: '  Bless you all  ', at: '2027-01-01T10:00:00Z', from })?.body).toBe('Bless you all');
  expect(readBlessing('c', { type: 'note', body: '   ', at: '2027-01-01T10:00:00Z', from })).toBeNull();
  expect(readBlessing('d', { type: 'gift', at: '2027-01-01T10:00:00Z', from })).toBeNull();
  expect(readBlessing('e', { type: 'heart', at: 'soon', from })).toBeNull();
  expect(readBlessing('f', null)).toBeNull();
  const long = readBlessing('g', { type: 'note', body: 'x'.repeat(1000), at: '2027-01-01T10:00:00Z', from });
  expect(long?.body).toHaveLength(BLESSING_MAX);
});

test('the title says who sent it', () => {
  const b = readBlessing('a', { type: 'heart', at: '2027-01-01T10:00:00Z', from })!;
  expect(blessingTitle(b)).toBe('Nani (Sushila) sent love ❤️');
  const n = readBlessing('b', { type: 'note', body: 'Hi', at: '2027-01-01T10:00:00Z', from: null })!;
  expect(blessingTitle(n)).toBe('Someone from your family');
});

test('unseen: newest first, only after the last seen, never your own', () => {
  const a = readBlessing('a', { type: 'heart', at: '2027-01-01T10:00:00Z', from })!;
  const b = readBlessing('b', { type: 'heart', at: '2027-01-03T10:00:00Z', from })!;
  const mine = readBlessing('m', { type: 'heart', at: '2027-01-04T10:00:00Z', from }, true)!;
  expect(unseen([a, b, mine], null).map((x) => x.id)).toEqual(['b', 'a']);
  expect(unseen([a, b], '2027-01-02T00:00:00Z').map((x) => x.id)).toEqual(['b']);
  expect(unseen([a, b], b.at)).toEqual([]);
});
