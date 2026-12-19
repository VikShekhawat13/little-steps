import { pregnancyProgress } from '@/features/household/pregnancy';
import { colourWeek, PLANT_COUNT, plantsGrown, trailPoint, trailStops } from '../journey';
import { crayonLines, jungleLines, lineOfTheDay, skyLines } from '../lines';
import { heart, isNightHour, LIGHTS_MAX, lightPlace, lightsLine, weekStars } from '../sky';

describe('jungle', () => {
  it('starts with one plant, adds one every four weeks and stops when full', () => {
    expect([0, 3, 4, 19, 20, 35, 36, 42].map(plantsGrown)).toEqual([1, 1, 2, 5, 6, 9, PLANT_COUNT, PLANT_COUNT]);
  });
});

describe('little sky', () => {
  it('adds one star a week to the heart and stops when it is full', () => {
    expect([-1, 0, 1, 23, 40, 42].map(weekStars)).toEqual([0, 0, 1, 23, 40, 40]);
    expect(heart).toHaveLength(40);
    for (const p of heart) expect(p.x > 28 && p.x < 170 && p.y > 0 && p.y < 120).toBe(true);
  });
  it('keeps the small lights inside the picture', () => {
    for (let i = 0; i < LIGHTS_MAX; i++) {
      const p = lightPlace(i);
      expect(p.x + 16 < 360 && p.y + 24 < 176).toBe(true);
    }
  });
  it('never makes a quiet day sound like too little', () => {
    const words = [0, 1, 5, 80].flatMap((n) => [lightsLine(n, true), lightsLine(n, false)]).concat(skyLines).join(' ');
    expect(words).not.toMatch(/only \d|less|fewer|missed|forgot|streak|goal/i);
    expect([isNightHour(5), isNightHour(6), isNightHour(18), isNightHour(19)]).toEqual([true, false, false, true]);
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
