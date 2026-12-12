import { daySummary } from '../stats';

const at = (d: number, h: number) => new Date(2030, 0, d, h).toISOString();

it('counts the day and splits sleep at midnight', () => {
  const logs = [
    { kind: 'feed' as const, at: at(2, 1), ended_at: null },
    { kind: 'feed' as const, at: at(1, 23), ended_at: null },
    { kind: 'nappy' as const, at: at(2, 3), ended_at: null },
    { kind: 'sleep' as const, at: at(1, 22), ended_at: at(2, 2) },
    { kind: 'sleep' as const, at: at(2, 9), ended_at: null },
  ];
  const r = daySummary(logs, '2030-01-02', Date.parse(at(2, 10)));
  expect(r).toEqual({ feeds: 1, nappies: 1, medicines: 0, sleepMs: 3 * 3_600_000 });
});
