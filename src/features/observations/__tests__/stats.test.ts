import { blockLabel, blockShortLabel, blockTotals, buildHeatmap, dailyCounts, peakBlock } from '../stats';

const at = (day: string, hh: number, mm = 0) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hh, mm).toISOString();
};

describe('buildHeatmap', () => {
  it('puts each event in its day and 3-hour block', () => {
    const h = buildHeatmap([at('2030-01-03', 0, 30), at('2030-01-03', 23, 59), at('2030-01-01', 14, 0)], '2030-01-03', 3, 3);
    expect(h.days).toEqual(['2030-01-01', '2030-01-02', '2030-01-03']);
    expect(h.cells[2][0]).toBe(1); // 00:30 → 12a block
    expect(h.cells[2][7]).toBe(1); // 23:59 → 9p block
    expect(h.cells[0][4]).toBe(1); // 14:00 → 12p block
    expect(h.total).toBe(3);
    expect(h.max).toBe(1);
  });

  it('crosses month and year boundaries', () => {
    const h = buildHeatmap([at('2029-12-31', 8)], '2030-01-02', 7);
    expect(h.days[0]).toBe('2029-12-27');
    expect(h.total).toBe(1);
  });
});

describe('peakBlock', () => {
  it('picks the busiest block, earliest on a tie', () => {
    const h = buildHeatmap([at('2030-01-01', 10), at('2030-01-01', 22), at('2030-01-02', 22), at('2030-01-02', 10)], '2030-01-02', 2);
    expect(blockTotals(h)[3]).toBe(2);
    expect(peakBlock(h)?.block).toBe(3);
    expect(peakBlock(h)?.label).toBe('9 am – noon');
  });

  it('is null with no events', () => {
    expect(peakBlock(buildHeatmap([], '2030-01-02'))).toBeNull();
  });
});

describe('labels', () => {
  it('reads naturally', () => {
    expect(blockLabel(0, 3)).toBe('midnight – 3 am');
    expect(blockLabel(7, 3)).toBe('9 pm – midnight');
    expect(blockShortLabel(0, 3)).toBe('12a');
    expect(blockShortLabel(4, 3)).toBe('12p');
    expect(blockShortLabel(7, 3)).toBe('9p');
  });
});

describe('dailyCounts', () => {
  it('counts events per day', () => {
    expect(dailyCounts([at('2030-01-01', 1), at('2030-01-01', 2), at('2030-01-03', 1)], ['2030-01-01', '2030-01-02', '2030-01-03'])).toEqual([
      2, 0, 1,
    ]);
  });
});
