import type { Entry } from '@/features/me/stats';
import { bornTogether, buildJourney, busiestHours, journeyBars, pregnancyInsights, pregnancyOf, ranges, type JourneyData, type Moment } from '../journey';

const at = (day: string, time = '09:00') => new Date(`${day}T${time}:00`).toISOString();
let n = 0;
const e = (kind: string, day: string, value: number): Entry => ({ id: `${++n}`, kind, at: at(day), value, detail: null });
const visit = (day: string): Moment => ({ id: `${++n}`, kind: 'visit', ref: 'v', day, emoji: '🩺', title: 'Check-up' });
const none: JourneyData = { kicks: [], contractions: [], dated: [], logs: [], mine: [] };
const due = '2031-06-01';
const birth = '2031-05-20';

it('runs from the pregnancy to today without a gap or an overlap', () => {
  for (const [b, today] of [[birth, '2031-08-01'], ['2031-06-12', '2034-01-31'], ['2031-02-10', '2031-02-10']]) {
    const r = ranges(due, b, today);
    for (let i = 1; i < r.length; i += 1) expect(new Date(`${r[i].from}T12:00Z`).getTime() - new Date(`${r[i - 1].to}T12:00Z`).getTime()).toBe(86_400_000);
    expect(r.filter((x) => x.part === 'expecting').pop()!.to < b).toBe(true);
    expect(r[r.length - 1].from <= today && r[r.length - 1].to >= today).toBe(true);
  }
  expect(ranges(due, birth, '2034-01-31').slice(-2).map((x) => x.title)).toEqual(['Year 2', 'Year 3']);
  expect(ranges(null, birth, '2031-06-01').map((x) => x.key)).toEqual(['m1']);
});

it('starts with the first chapter that has a note, and keeps quiet times in between', () => {
  const j = buildJourney({ ...none, dated: [visit('2031-01-10')] }, due, birth, '2031-07-25');
  expect(j.map((c) => [c.key, c.empty])).toEqual([['t2', false], ['t3', true], ['m1', true], ['m2', true], ['m3', true]]);
  expect(j[4].current).toBe(true);
  expect(buildJourney(none, due, birth, birth).map((c) => c.key)).toEqual(['m1']);
});

it('counts the day of birth once: kicks with the pregnancy, the rest with baby', () => {
  const j = buildJourney(
    { ...none, kicks: [at('2031-05-19'), at(birth, '02:00')], contractions: [at(birth, '03:00')], dated: [visit(birth)], mine: [e('mood', birth, 5)] },
    due,
    birth,
    '2031-05-25'
  );
  expect(j.map((c) => [c.key, c.kicks, c.contractions, c.moments.length, c.mine.moods.length])).toEqual([['t3', 2, 1, 2, 0], ['m1', 0, 0, 1, 1]]);
});

it("adds up baby's logs, without pumping or a sleep that still runs", () => {
  const log = (kind: 'feed' | 'sleep' | 'nappy', method: string | null, ended: string | null) =>
    ({ kind, method, at: at('2031-05-21', '10:00'), ended_at: ended && at('2031-05-21', ended) }) as JourneyData['logs'][number];
  const [m1] = buildJourney({ ...none, logs: [log('feed', 'bottle', null), log('feed', 'pump', null), log('nappy', 'wet', null), log('sleep', null, '11:30'), log('sleep', null, null)] }, due, birth, '2031-05-25');
  expect([m1.feeds, m1.nappies, m1.sleepMs]).toEqual([1, 1, 5_400_000]);
});

it("keeps a parent's numbers as they are: counted moods, gaps left as gaps", () => {
  const mine = [e('weight', '2031-04-01', 70000), e('weight', '2031-04-20', 71000), e('sleep', '2031-04-02', 400), e('sleep', '2031-04-03', 500), e('mood', '2031-04-02', 2), e('mood', '2031-04-03', 4)];
  const [t3] = buildJourney({ ...none, mine }, due, birth, '2031-05-25');
  expect(t3.mine).toEqual({
    moods: [{ mood: 4, days: 1 }, { mood: 2, days: 1 }],
    weight: { first: 70000, last: 71000, entries: 2 },
    activity: null,
    sleep: { average: 450, days: 2 },
    water: null,
  });
});

it('draws one line of months right across the birth, with no more than ten steps', () => {
  const mine = [e('sleep', '2031-03-31', 420), e('sleep', '2031-07-02', 300), e('sleep', '2031-07-03', 360)];
  const short = journeyBars('sleep', mine, birth, '2031-07-31');
  expect(short.map((b) => b.value)).toEqual([420, null, null, null, 330]);
  expect(short.map((b) => b.birth)).toEqual([false, false, true, false, false]);
  const long = journeyBars('sleep', mine, birth, '2034-07-31');
  expect(long.length).toBeLessThanOrEqual(10);
  expect(long.filter((b) => b.birth)).toHaveLength(1);
  expect(journeyBars('water', mine, birth, '2031-07-31')).toEqual([]);
});

it('tells twins from an older child, and finds the right pregnancy by its dates', () => {
  const b = (id: string, birth_date: string) => ({ id, nickname: id, birth_date });
  expect(bornTogether([b('two', '2031-05-21'), b('one', birth), b('big', '2028-01-01')]).map((x) => x.id)).toEqual(['one', 'two']);
  expect(pregnancyOf([{ due_date: '2033-01-01' }, { due_date: due }], birth)).toEqual({ due_date: due });
  expect(pregnancyOf([{ due_date: due }], '2028-01-01')).toBeNull();
});

it('sums up the pregnancy, and names the busiest hours only when there are enough kicks', () => {
  const kicks = Array.from({ length: 20 }, (_, i) => at('2031-04-02', i < 15 ? '21:30' : '08:00'));
  expect(pregnancyInsights({ kicks, dated: [visit('2031-04-02'), visit('2031-05-30')] }, due, birth)).toEqual({ weeks: 38, kicks: 20, visits: 1, letters: 0, busiest: { from: 21, to: 24 } });
  expect(busiestHours(kicks.slice(0, 5))).toBeNull();
});
