import { attention, markDone, type AttentionInput } from '../attention';

const now = new Date('2027-01-10T09:00:00');
const base: AttentionInput = {
  now,
  visits: [],
  due: [],
  medicines: [],
  names: [],
  love: 0,
  partnerLetters: [],
  requests: 0,
  remindersEnabled: true,
  notifyChoice: 'suggested',
  diaryPaused: false,
  trial: null,
  done: [],
};
const keys = (x: Partial<AttentionInput>) => attention({ ...base, ...x }).map((i) => i.key);

describe('Needs you', () => {
  it('is empty when nothing needs anyone', () => {
    expect(attention(base)).toEqual([]);
  });

  it('shows visits today and tomorrow, today first', () => {
    const visits = [
      { id: 'b', starts_at: new Date('2027-01-11T10:00:00').toISOString(), open_questions: 0 },
      { id: 'a', starts_at: new Date('2027-01-10T15:00:00').toISOString(), open_questions: 2 },
      { id: 'c', starts_at: new Date('2027-01-14T10:00:00').toISOString(), open_questions: 0 },
    ];
    const out = attention({ ...base, visits });
    expect(out.map((i) => i.key)).toEqual(['visit:a', 'visit:b']);
    expect(out[0].title).toContain('today');
    expect(out[0].body).toBe('2 questions noted to ask');
    expect(out[1].action).toMatchObject({ label: 'Add a question', url: '/care/visit?id=b' });
  });

  it('groups what is due today and tomorrow', () => {
    const due = [
      { id: '1', date: '2027-01-10', status: 'planned' },
      { id: '2', date: '2027-01-10', status: 'done' },
      { id: '3', date: '2027-01-11', status: 'planned' },
    ];
    const out = attention({ ...base, due });
    expect(out.map((i) => i.key)).toEqual(['due:2027-01-10', 'due:2027-01-11']);
    expect(out[0].body).toBe('1 thing on your vaccines and tests list');
  });

  it('offers "Given" once a medicine reminder has come, for half a day', () => {
    const m = (at: string, again = false) => ({ id: at, at: new Date(at).toISOString(), hours: 4, again });
    expect(keys({ medicines: [m('2027-01-10T04:00:00')] })).toEqual(['medicine:2027-01-10T04:00:00']);
    expect(keys({ medicines: [m('2027-01-10T07:00:00')] })).toEqual([]); // not yet
    expect(keys({ medicines: [m('2027-01-09T12:00:00')] })).toEqual([]); // long past
    expect(keys({ medicines: [m('2027-01-10T04:00:00', true)] })).toEqual([]); // already given
  });

  it('shows news from people before what is coming up', () => {
    const out = keys({
      names: [{ id: 'n2' }, { id: 'n1' }],
      love: 2,
      partnerLetters: [{ id: 'l', at: '2027-01-09T20:00:00Z' }],
      requests: 1,
      notifyChoice: null,
      trial: { daysLeft: 3, until: '2027-01-13', calm: false },
      diaryPaused: true,
    });
    expect(out).toEqual(['letter:l', 'names:n2', 'love', 'requests:1', 'trial:2027-01-13:3', 'choose', 'diary-paused']);
  });

  it('leaves out old letters, a trial with time left, and what was marked done', () => {
    expect(keys({ partnerLetters: [{ id: 'l', at: '2026-12-01T20:00:00Z' }] })).toEqual([]);
    expect(keys({ trial: { daysLeft: 20, until: 'x', calm: false } })).toEqual([]);
    expect(keys({ trial: { daysLeft: 30, until: 'x', calm: false } })).toEqual(['trial-start:x']);
    // Nothing is asked in the first two weeks after the birth.
    expect(keys({ trial: { daysLeft: 2, until: 'x', calm: true } })).toEqual([]);
    // "Done" hides today's count; tomorrow's comes back.
    expect(keys({ trial: { daysLeft: 6, until: 'x', calm: false }, done: ['trial:x:7'] })).toEqual(['trial:x:6']);
    expect(keys({ names: [{ id: 'n1' }], done: ['names:n1'] })).toEqual([]);
    // A newer name brings it back.
    expect(keys({ names: [{ id: 'n2' }, { id: 'n1' }], done: ['names:n1'] })).toEqual(['names:n2']);
  });

  it('keeps the done list short', () => {
    let done: string[] = [];
    for (let i = 0; i < 60; i++) done = markDone(done, `k${i}`);
    expect(done).toHaveLength(50);
    expect(markDone(['a', 'b'], 'a')).toEqual(['b', 'a']);
  });
});
