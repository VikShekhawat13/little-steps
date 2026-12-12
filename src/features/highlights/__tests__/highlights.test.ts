import { periodStats, tally, weekNumber, weekRange, type StatRow } from '@/features/baby/stats';
import { gapNote, kindWords, lookAhead, monthNumber, monthRange, nappiesPerWeek, nextAge, weekForToday, weeklyTrend, weekReadyTimes } from '../highlights';

const BIRTH = '2030-01-01'; // a Tuesday
const at = (day: number, h: number, min = 0) => new Date(2030, 0, day, h, min).toISOString();
const feed = (day: number, h: number): StatRow => ({ kind: 'feed', at: at(day, h), ended_at: null, method: 'bottle' });
const nappy = (day: number, h: number, method: 'wet' | 'dirty' | 'both' = 'wet'): StatRow => ({ kind: 'nappy', at: at(day, h), ended_at: null, method });
const sleep = (d1: number, h1: number, d2: number, h2: number): StatRow => ({ kind: 'sleep', at: at(d1, h1), ended_at: at(d2, h2), method: null });
const noon = (day: number) => new Date(2030, 0, day, 12).getTime();

describe('weeks and months of life', () => {
  it('week 1 is the birth day and the next six', () => {
    expect(weekNumber(BIRTH, '2030-01-07')).toBe(1);
    expect(weekNumber(BIRTH, '2030-01-08')).toBe(2);
    expect(weekRange(BIRTH, 2)).toEqual({ from: '2030-01-08', to: '2030-01-14' });
  });
  it('months follow the calendar without gaps, also from the 31st', () => {
    for (const birth of [BIRTH, '2030-01-31', '2028-02-29']) {
      for (let m = 1; m < 26; m++) {
        const next = monthRange(birth, m + 1).from;
        expect(monthRange(birth, m).to < next).toBe(true);
        expect(monthNumber(birth, next)).toBe(m + 1);
        expect(monthNumber(birth, monthRange(birth, m).to)).toBe(m);
      }
    }
  });
});

describe('periodStats', () => {
  const logs = [feed(2, 3), feed(2, 12), feed(3, 23), nappy(2, 4, 'both'), nappy(2, 9), sleep(2, 22, 3, 2), sleep(4, 10, 4, 11)];
  const s = periodStats(logs, '2030-01-01', '2030-01-07', noon(5));
  it('adds up, and leaves out days that are still to come', () => {
    expect(s).toMatchObject({ feeds: 3, nappies: 2, nightFeeds: 2, entries: 7, daysLogged: 3 });
    expect(s.days).toHaveLength(5);
    expect(s.sleepMs).toBe(5 * 3_600_000);
    expect(s.longestSleep).toEqual({ ms: 4 * 3_600_000, at: at(2, 22) });
  });
  it('a nappy that was both counts as wet and dirty', () => {
    expect(s.days[1]).toMatchObject({ wet: 2, dirty: 1, nappies: 2 });
  });
  it('a sleep running past midnight does not make the next day a logged one', () => {
    const p = periodStats([sleep(2, 22, 3, 4)], '2030-01-01', '2030-01-03', noon(5));
    expect(p.days.map((d) => d.logged)).toEqual([false, true, false]);
    expect(p.days[2].sleepMs).toBe(4 * 3_600_000);
  });
  it('an unfinished sleep is never the longest', () => {
    const open: StatRow = { kind: 'sleep', at: at(1, 1), ended_at: null, method: null };
    expect(periodStats([open], '2030-01-01', '2030-01-07', noon(5)).longestSleep).toBeNull();
  });
  it('says honestly that days are missing', () => {
    expect(gapNote(s)).toBe('Logged on 3 of 5 days. The other days are only missing notes.');
    expect(gapNote(periodStats([], '2030-01-01', '2030-01-07', noon(5)))).toBeNull();
  });
});

it('words are about the effort and never judge', () => {
  const all = [kindWords({ entries: 0, nightFeeds: 0 }, false), kindWords({ entries: 1, nightFeeds: 0 }), kindWords({ entries: 9, nightFeeds: 1 }), kindWords({ entries: 99, nightFeeds: 14 })];
  expect(all[1]).toContain('1 little moment of');
  expect(all[2]).toContain('1 feed logged');
  expect(all[3]).toContain('14 feeds logged');
  expect(all[0]).toContain('gather here');
  expect(kindWords({ entries: 0, nightFeeds: 0 })).toContain('that is fine');
  for (const t of all) expect(t).not.toMatch(/normal|healthy|too (few|many|little|much)|better|worse|fewer|more than|should|\bmum\b|\bmom\b|\bdad\b/i);
});

describe('trends', () => {
  it('averages only days with entries, and leaves today out', () => {
    const logs = [feed(1, 8), feed(1, 10), feed(3, 8), feed(3, 9), feed(3, 10), feed(3, 11), feed(9, 8), feed(10, 8), feed(10, 9), feed(10, 10)];
    expect(weeklyTrend(logs, BIRTH, '2030-01-10', 'feeds', noon(10))).toEqual([
      { week: 1, value: 3, daysUsed: 2 },
      { week: 2, value: 1, daysUsed: 1 },
    ]);
  });
  it('gives no number instead of zero when nothing was logged', () => {
    expect(weeklyTrend([], BIRTH, '2030-01-10', 'sleep', noon(10)).map((p) => p.value)).toEqual([null, null]);
  });
});

describe('looking ahead', () => {
  it('counts weeks, then months, then years', () => {
    expect(nextAge(BIRTH, BIRTH)).toEqual({ label: '1 week old', on: '2030-01-08' });
    expect(nextAge(BIRTH, '2030-01-08')).toEqual({ label: '2 weeks old', on: '2030-01-15' });
    expect(nextAge(BIRTH, '2030-03-28')).toEqual({ label: '3 months old', on: '2030-04-01' });
    expect(nextAge(BIRTH, '2030-04-01')).toEqual({ label: '4 months old', on: '2030-05-01' });
    expect(nextAge(BIRTH, '2030-12-15')).toEqual({ label: '1 year old', on: '2031-01-01' });
    expect(nextAge(BIRTH, '2031-12-15')).toEqual({ label: '2 years old', on: '2032-01-01' });
    expect(nextAge(BIRTH, '2033-01-01')).toEqual({ label: '4 years old', on: '2034-01-01' });
  });
  it('estimates nappies only from enough full days', () => {
    const days = (n: number) => Array.from({ length: n }, (_, i) => [nappy(9 - i, 8), nappy(9 - i, 12), nappy(9 - i, 18)]).flat();
    expect(nappiesPerWeek(days(3), BIRTH, '2030-01-10', noon(10))).toBeNull();
    expect(nappiesPerWeek(days(4), BIRTH, '2030-01-10', noon(10))).toBe(25);
    expect(nappiesPerWeek([], BIRTH, BIRTH, noon(1))).toBeNull();
  });
  it('mentions dates and shopping only', () => {
    const lines = lookAhead({ birthDate: BIRTH, logs: [], vaccineDates: ['2030-01-09', '2030-01-20', '2030-02-12', '2030-03-01'], today: '2030-01-09', now: noon(9) });
    expect(lines).toEqual(['2 weeks old on Tuesday', '2 vaccines in the next 2 weeks']);
    expect(lookAhead({ birthDate: BIRTH, logs: [], vaccineDates: [], today: '2030-01-14', now: noon(14) })).toEqual(['2 weeks old tomorrow']);
  });
});

it('shows the finished week for two days, then the new one', () => {
  expect(weekForToday(BIRTH, '2030-01-03')).toEqual({ week: 1, finished: false });
  expect(weekForToday(BIRTH, '2030-01-08')).toEqual({ week: 1, finished: true });
  expect(weekForToday(BIRTH, '2030-01-10')).toEqual({ week: 2, finished: false });
});

it('plans one note at 7 pm after each week', () => {
  const times = weekReadyTimes(BIRTH, new Date(2030, 0, 8, 12));
  expect(times.map((t) => [t.getMonth(), t.getDate(), t.getHours()])).toEqual([[0, 8, 19], [0, 15, 19], [0, 22, 19], [0, 29, 19]]);
  expect(weekReadyTimes(BIRTH, new Date(2030, 0, 8, 20))[0].getDate()).toBe(15);
});

it('tallies choices, most often first', () => {
  expect(tally(['Yellow', null, 'Green', 'Yellow'])).toEqual([['Yellow', 2], ['Green', 1]]);
});
