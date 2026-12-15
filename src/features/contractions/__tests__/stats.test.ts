import { barShare, breathPhase, hourHills, lastHour, withTimes } from '../stats';

const at = (min: number) => new Date(2030, 0, 1, 10, min).toISOString();
const one = (id: string, from: number, to: number | null) => ({ id, started_at: at(from), ended_at: to == null ? null : at(to), note: null });

it('measures from start to start, newest first', () => {
  const list = withTimes([one('c', 20, null), one('b', 10, 11), one('a', 0, 1)]);
  expect(list.map((x) => x.sincePreviousMs)).toEqual([600_000, 600_000, null]);
  expect(list[0].lastedMs).toBeNull();
  expect(list[1].lastedMs).toBe(60_000);
});

it('starts over after a long break', () => {
  expect(withTimes([one('b', 200, 201), one('a', 0, 1)])[0].sincePreviousMs).toBeNull();
});

it('averages only the last hour', () => {
  const list = withTimes([one('c', 80, 82), one('b', 70, 71), one('a', 0, 1)]);
  const r = lastHour(list, Date.parse(at(90)));
  expect(r.count).toBe(2);
  expect(r.lastedMs).toBe(90_000);
  expect(lastHour([], 0)).toEqual({ count: 0, lastedMs: null, apartMs: null });
});

it('follows the breath: 4 seconds in, 6 out, also when opened halfway', () => {
  expect(breathPhase(0)).toEqual({ inhale: true, leftMs: 4000 });
  expect(breathPhase(3999).inhale).toBe(true);
  expect(breathPhase(4000)).toEqual({ inhale: false, leftMs: 6000 });
  expect(breathPhase(12_500)).toEqual({ inhale: true, leftMs: 1500 });
});

it('draws a hill only for the last hour, newest on the right', () => {
  const list = withTimes([one('c', 89, 90), one('b', 60, 61), one('a', 0, 1)]);
  const hills = hourHills(list, Date.parse(at(90)), 300, 60);
  expect(hills).toHaveLength(2);
  const mid = (d: string) => Number(d.split('Q')[1].split(' ')[0]);
  expect(mid(hills[0])).toBeGreaterThan(mid(hills[1]));
  const ends = hills.flatMap((d) => [Number(d.slice(1).split(' ')[0]), Number(d.split(' ').slice(-3, -2)[0])]);
  expect(Math.min(...ends)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...ends)).toBeLessThanOrEqual(300);
  expect(hills.every((d) => !d.includes('NaN'))).toBe(true);
});

it('fills a bar by length, never past full', () => {
  expect(barShare(45_000)).toBe(0.5);
  expect(barShare(10 * 60_000)).toBe(1);
  expect(barShare(0)).toBe(0.03);
});
