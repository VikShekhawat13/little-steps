import { activityTotals, daySummary, dayStrip, sleepType, type StatRow } from '../stats';

const at = (d: number, h: number) => new Date(2030, 0, d, h).toISOString();

it('counts the day and splits sleep at midnight', () => {
  const logs: StatRow[] = [
    { kind: 'feed', at: at(2, 1), ended_at: null, method: 'bottle' },
    { kind: 'feed', at: at(2, 2), ended_at: null, method: 'pump' },
    { kind: 'feed', at: at(2, 4), ended_at: null, method: 'water' },
    { kind: 'feed', at: at(1, 23), ended_at: null, method: 'bottle' },
    { kind: 'nappy', at: at(2, 3), ended_at: null, method: 'wet' },
    { kind: 'activity', at: at(2, 7), ended_at: at(2, 8), method: 'tummy' },
    { kind: 'activity', at: at(2, 5), ended_at: at(2, 6), method: 'bath' },
    { kind: 'sleep', at: at(1, 22), ended_at: at(2, 2), method: null },
    { kind: 'sleep', at: at(2, 9), ended_at: null, method: null },
  ];
  const r = daySummary(logs, '2030-01-02', Date.parse(at(2, 10)));
  expect(r).toEqual({ feeds: 1, nappies: 1, medicines: 0, naps: 1, sleepMs: 3 * 3_600_000, playMs: 3_600_000 });
});

it('a sleep is a nap by day and night sleep after 7 pm, unless the parent chose', () => {
  expect([6, 14, 18, 19, 2].map((h) => sleepType({ at: at(2, h), method: null }))).toEqual(['nap', 'nap', 'nap', 'night', 'night']);
  expect(sleepType({ at: at(2, 14), method: 'night' })).toBe('night');
});

describe('day strip', () => {
  const now = Date.parse(at(2, 12));
  const strip = (logs: StatRow[], notes: string[] = []) => dayStrip(logs, notes, '2030-01-02', now);
  it('cuts at midnight, runs up to now, and keeps short things visible', () => {
    const parts = strip([
      { kind: 'sleep', at: at(1, 22), ended_at: at(2, 6), method: null },
      { kind: 'sleep', at: at(2, 9), ended_at: null, method: null },
      { kind: 'nappy', at: at(2, 7), ended_at: null, method: 'wet' },
    ]);
    expect(parts.map((p) => [p.group, p.from])).toEqual([['sleep', 0], ['sleep', 9 / 24], ['care', 7 / 24]]);
    expect(parts[0].width).toBeCloseTo(0.25);
    expect(parts[1].width).toBeCloseTo(3 / 24);
    expect(parts[2].width).toBeGreaterThan(0);
  });
  it('leaves out yesterday, and never runs off the edge', () => {
    expect(strip([{ kind: 'feed', at: at(1, 23), ended_at: null, method: 'bottle' }])).toEqual([]);
    const [late] = dayStrip([{ kind: 'feed', at: new Date(2030, 0, 2, 23, 59).toISOString(), ended_at: null, method: 'bottle' }], [], '2030-01-02', Date.parse(at(3, 1)));
    expect(late.from + late.width).toBeLessThanOrEqual(1.000001);
  });
  it('shows baby notes as health', () => expect(strip([], [at(2, 8)])[0].group).toBe('health'));
});

it('adds up activities, with own ones under their name', () => {
  const a = { kind: 'activity' as const, name: null };
  const rows = [
    { ...a, method: 'tummy' as const, at: at(2, 8), ended_at: at(2, 9) },
    { ...a, method: 'tummy' as const, at: at(3, 8), ended_at: null },
    { ...a, method: 'own' as const, name: 'Singing', at: at(3, 9), ended_at: at(3, 11) },
    { ...a, method: 'bath' as const, at: at(9, 9), ended_at: null },
  ];
  expect(activityTotals(rows, '2030-01-01', '2030-01-07').map((x) => [x.label, x.times, x.ms])).toEqual([['Singing', 1, 7_200_000], ['Tummy time', 2, 3_600_000]]);
});
