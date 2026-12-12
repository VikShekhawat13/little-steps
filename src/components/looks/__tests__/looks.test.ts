import { pregnancyProgress } from '@/features/household/pregnancy';
import { colourWeek, PLANT_COUNT, plantsGrown, trailPoint, trailStops } from '../journey';
import { crayonLines, jungleLines, lineOfTheDay } from '../lines';

describe('jungle', () => {
  it('starts with one plant, adds one every four weeks and stops when full', () => {
    expect([0, 3, 4, 19, 20, 35, 36, 42].map(plantsGrown)).toEqual([1, 1, 2, 5, 6, 9, PLANT_COUNT, PLANT_COUNT]);
  });
});

describe('crayon box', () => {
  it('has every drawing coloured before the due date', () => {
    const count = Object.keys(crayonLines).length;
    expect(colourWeek(0)).toBe(0);
    expect(colourWeek(count - 1)).toBeLessThan(40);
  });
});

describe('trail', () => {
  const due = '2031-05-20';

  it('ends on the due date and agrees with the trimester shown in the header', () => {
    const stops = trailStops(due);
    expect(stops[stops.length - 1].date).toBe(due);
    const second = stops.find((s) => s.title.startsWith('Second'))!;
    const third = stops.find((s) => s.title.startsWith('Third'))!;
    expect(pregnancyProgress(due, second.date)).toMatchObject({ weeks: 14, days: 0, trimester: 2 });
    expect(pregnancyProgress(due, third.date)).toMatchObject({ weeks: 28, days: 0, trimester: 3 });
  });

  it('stays inside its box, even past the due date', () => {
    for (const t of [-1, 0, 0.3, 0.77, 1, 1.4]) {
      const p = trailPoint(t, 300, 46);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(300);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(46);
    }
  });
});

describe('notes', () => {
  it('keeps one note all day and moves on the next day', () => {
    const a = lineOfTheDay(jungleLines, '2031-01-31');
    expect(lineOfTheDay(jungleLines, '2031-02-01')).toBe((a + 1) % jungleLines.length);
  });

  it('fits in the speech bubble', () => {
    for (const line of [...jungleLines, ...Object.values(crayonLines).flat()]) expect(line.length).toBeLessThanOrEqual(64);
  });
});
