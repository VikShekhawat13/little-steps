import { CATEGORIES, categoryFor, cleanText, GENTLE, GROUP_OF, type NoteKind } from '../kinds';
import {
  diaryIgnored,
  limitGentle,
  planBackup,
  planBag,
  planDiary,
  planDueToday,
  planFirsts,
  planKicks,
  planLetter,
  planSleepLong,
  planTrialEnd,
  planVisitAfter,
  planVisitAsk,
  type Note,
} from '../plan';

const q = { quietFrom: 21, quietTo: 8 };
const local = (s: string) => new Date(s); // no Z: the phone's own clock
const note = (at: string, kind: NoteKind): Note => ({ at: local(at), kind, title: 't', body: 'b' });

describe('visit notes', () => {
  const visit = { id: 'v1', starts_at: local('2027-01-10T10:30:00').toISOString() };

  it('asks three days before and the evening before, at 7 pm', () => {
    const out = planVisitAsk([visit], local('2027-01-01T12:00:00'));
    expect(out.map((n) => n.at.getTime())).toEqual([local('2027-01-07T19:00:00').getTime(), local('2027-01-09T19:00:00').getTime()]);
    expect(out[1].body).toContain('tomorrow');
    expect(out[0].data).toEqual({ visitId: 'v1' });
    expect(out[0].category).toBe('visitask');
  });

  it('skips times already past, and visits already over', () => {
    expect(planVisitAsk([visit], local('2027-01-08T09:00:00'))).toHaveLength(1);
    expect(planVisitAsk([visit], local('2027-01-11T09:00:00'))).toHaveLength(0);
  });

  it('asks how it went two hours later, moved out of quiet hours', () => {
    const late = { id: 'v2', starts_at: local('2027-01-10T20:00:00').toISOString() };
    const out = planVisitAfter([visit, late], q, local('2027-01-01T12:00:00'));
    expect(out[0].at.getTime()).toBe(local('2027-01-10T12:30:00').getTime());
    expect(out[1].at.getTime()).toBe(local('2027-01-11T08:00:00').getTime());
  });
});

describe('due today', () => {
  it('groups what is due on one day into one note at 6 pm', () => {
    const items = [
      { id: 'a', date: '2027-02-01', status: 'planned' },
      { id: 'b', date: '2027-02-01', status: 'planned' },
      { id: 'c', date: '2027-02-01', status: 'done' },
    ];
    const out = planDueToday(items, local('2027-01-20T10:00:00'));
    expect(out).toHaveLength(1);
    expect(out[0].at.getTime()).toBe(local('2027-02-01T18:00:00').getTime());
    expect(out[0].data).toEqual({ ids: ['a', 'b'] });
    expect(out[0].body).toContain('2 things');
  });
});

describe('the diary and other habits', () => {
  it('plans the next three evenings, from tonight if the time is still ahead', () => {
    const out = planDiary(20 * 60 + 30, local('2027-01-05T18:00:00'));
    expect(out.map((n) => n.at.getTime())).toEqual(
      ['2027-01-05', '2027-01-06', '2027-01-07'].map((d) => local(`${d}T20:30:00`).getTime())
    );
    expect(planDiary(20 * 60 + 30, local('2027-01-05T21:00:00'))[0].at.getTime()).toBe(local('2027-01-06T20:30:00').getTime());
    expect(planDiary(null, local('2027-01-05T18:00:00'))).toEqual([]);
  });

  it('counts kicks only from week 28 to the due date', () => {
    // Due 2027-03-01: week 28 starts on 2026-12-07.
    expect(planKicks(19 * 60, '2027-03-01', local('2026-11-20T10:00:00'))).toHaveLength(0);
    expect(planKicks(19 * 60, '2027-03-01', local('2026-12-10T10:00:00'))).toHaveLength(3);
    expect(planKicks(19 * 60, '2027-03-01', local('2027-03-01T20:00:00'))).toHaveLength(0);
    expect(planKicks(null, '2027-03-01', local('2026-12-10T10:00:00'))).toHaveLength(0);
  });

  it('plans monthly notes for the next two months, only when on', () => {
    expect(planLetter(false, local('2027-01-05T10:00:00'))).toEqual([]);
    expect(planLetter(true, local('2027-01-05T10:00:00')).map((n) => n.at.getTime())).toEqual([
      local('2027-02-01T19:00:00').getTime(),
      local('2027-03-01T19:00:00').getTime(),
    ]);
    const baby = { id: 'c1', birth_date: '2027-01-30' };
    const firsts = planFirsts(true, baby, local('2027-02-01T10:00:00'));
    expect(firsts[0].at.getTime()).toBe(local('2027-02-28T18:00:00').getTime());
    expect(firsts[0].data).toEqual({ childId: 'c1' });
    expect(planBackup(true, local('2027-01-05T10:00:00'))).toHaveLength(2);
  });

  it('mentions the bag at weeks 32 and 36 only while the list is open', () => {
    const now = local('2026-12-01T10:00:00');
    expect(planBag('2027-03-01', true, now).map((n) => n.at.getTime())).toEqual([local('2027-01-04T11:00:00').getTime(), local('2027-02-01T11:00:00').getTime()]);
    expect(planBag('2027-03-01', false, now)).toEqual([]);
  });

  it('asks about a long sleep only outside quiet hours', () => {
    const day = planSleepLong([{ id: 's', at: local('2027-01-05T10:00:00').toISOString() }], q, local('2027-01-05T11:00:00'));
    expect(day[0].at.getTime()).toBe(local('2027-01-05T14:00:00').getTime());
    expect(day[0].data).toEqual({ logId: 's' });
    expect(planSleepLong([{ id: 's', at: local('2027-01-05T20:00:00').toISOString() }], q, local('2027-01-05T21:00:00'))).toEqual([]);
  });
});

describe('trial', () => {
  it('comes two days before the end at 11 am, and not in the calm weeks after a birth', () => {
    const until = local('2027-02-10T15:00:00').toISOString();
    const out = planTrialEnd(until, () => false, local('2027-02-01T10:00:00'));
    expect(out.map((n) => n.at.getTime())).toEqual([local('2027-02-08T11:00:00').getTime()]);
    expect(planTrialEnd(until, () => true, local('2027-02-01T10:00:00'))).toEqual([]);
    expect(planTrialEnd(null, () => false, local('2027-02-01T10:00:00'))).toEqual([]);
  });
});

describe('limits', () => {
  it('keeps at most three gentle notes a day, and none in quiet hours', () => {
    const out = limitGentle(
      [
        note('2027-01-05T09:00:00', 'diary'),
        note('2027-01-05T10:00:00', 'visit-ask'),
        note('2027-01-05T11:00:00', 'bag'),
        note('2027-01-05T12:00:00', 'letter'),
        note('2027-01-05T13:00:00', 'kicks'),
        note('2027-01-05T22:00:00', 'firsts'),
        note('2027-01-05T23:00:00', 'due-today'),
      ],
      q
    );
    expect(out.map((n) => n.kind)).toEqual(['diary', 'visit-ask', 'bag', 'kicks', 'due-today']);
  });

  it('counts diary notes left alone since the last answer', () => {
    const sent = ['2027-01-01T20:30:00Z', '2027-01-02T20:30:00Z', '2027-01-03T20:30:00Z', '2027-01-04T20:30:00Z'];
    const now = new Date('2027-01-03T23:00:00Z');
    expect(diaryIgnored(sent, null, now)).toBe(3);
    expect(diaryIgnored(sent, '2027-01-02T21:00:00Z', now)).toBe(1);
  });
});

describe('kinds', () => {
  it('has no buttons with app lock on', () => {
    expect(categoryFor('diary', true)).toBeUndefined();
    expect(categoryFor('diary', false)).toBe('diary');
  });

  it('uses category ids Expo accepts, and at most three buttons each', () => {
    for (const [id, buttons] of Object.entries(CATEGORIES)) {
      expect(id).not.toMatch(/[:-]/);
      expect(buttons.length).toBeLessThanOrEqual(3);
    }
  });

  it('puts every kind in a group, and keeps typed text short', () => {
    for (const k of GENTLE) expect(GROUP_OF[k]).toBeDefined();
    expect(cleanText(`  ${'a'.repeat(400)} `)).toHaveLength(280);
    expect(cleanText(undefined)).toBe('');
  });

  it('never says what or who on a lock screen', () => {
    const words = [
      ...planVisitAsk([{ id: 'v', starts_at: local('2027-01-10T10:30:00').toISOString() }], local('2027-01-01T12:00:00')),
      ...planDiary(1200, local('2027-01-01T12:00:00')),
      ...planSleepLong([{ id: 's', at: local('2027-01-05T10:00:00').toISOString() }], q, local('2027-01-05T11:00:00')),
    ]
      .map((n) => `${n.title} ${n.body}`)
      .join(' ');
    expect(words).not.toMatch(/forgot|missing|overdue|incomplete/i);
  });
});
