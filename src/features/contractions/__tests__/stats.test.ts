import { lastHour, withTimes } from '../stats';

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
