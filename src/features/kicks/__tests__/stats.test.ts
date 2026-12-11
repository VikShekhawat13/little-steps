import { activeDurationMs, timeToGoalMs, weekTrends } from '../stats';

// Local-time timestamps, so the day and hour buckets match whatever time zone the tests run in.
const at = (day: string, hh: number, mm = 0) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hh, mm).toISOString();
};

describe('activeDurationMs', () => {
  const start = at('2030-05-10', 21, 0);

  it('measures a finished session', () => {
    expect(activeDurationMs({ started_at: start, ended_at: at('2030-05-10', 21, 20), paused_at: null, paused_ms: 0 })).toBe(
      20 * 60_000
    );
  });

  it('leaves out completed pauses', () => {
    expect(
      activeDurationMs({ started_at: start, ended_at: at('2030-05-10', 21, 20), paused_at: null, paused_ms: 5 * 60_000 })
    ).toBe(15 * 60_000);
  });

  it('stops the clock while a running session is paused', () => {
    const s = { started_at: start, ended_at: null, paused_at: at('2030-05-10', 21, 10), paused_ms: 0 };
    const later = Date.parse(at('2030-05-10', 21, 40));
    expect(activeDurationMs(s, later)).toBe(10 * 60_000);
  });

  it('never goes negative', () => {
    expect(activeDurationMs({ started_at: start, ended_at: null, paused_at: null, paused_ms: 0 }, Date.parse(start) - 1000)).toBe(0);
  });
});

describe('timeToGoalMs', () => {
  const start = at('2030-05-10', 9, 0);

  it('is null until 10 movements', () => {
    const nine = Array.from({ length: 9 }, (_, i) => at('2030-05-10', 9, i + 1));
    expect(timeToGoalMs(start, nine)).toBeNull();
  });

  it('uses the 10th movement in time order', () => {
    const times = Array.from({ length: 12 }, (_, i) => at('2030-05-10', 9, (i + 1) * 2)).reverse();
    expect(timeToGoalMs(start, times)).toBe(20 * 60_000);
  });
});

describe('weekTrends', () => {
  it('counts the last 7 days and names the busiest slot', () => {
    const times = [
      at('2030-05-10', 21, 5),
      at('2030-05-10', 22, 30),
      at('2030-05-09', 23, 10),
      at('2030-05-08', 10, 0),
      at('2030-05-01', 21, 0), // older than 7 days: ignored
    ];
    const t = weekTrends(times, '2030-05-10');
    expect(t.total).toBe(4);
    expect(t.activeDays).toBe(3);
    expect(t.heatmap.days).toHaveLength(7);
    expect(t.heatmap.days[6]).toBe('2030-05-10');
    expect(t.summary).toBe('Most movements in the last 7 days were logged between 9 pm and midnight.');
  });

  it('says so when nothing was logged', () => {
    const t = weekTrends([], '2030-05-10');
    expect(t.total).toBe(0);
    expect(t.summary).toBe('No movements logged in the last 7 days yet.');
  });
});
