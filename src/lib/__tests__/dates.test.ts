import { formatDuration, formatHour, formatStopwatch, formatTime, relativeDay } from '../dates';

describe('time formatting', () => {
  it('formats durations for people', () => {
    expect(formatDuration(45_000)).toBe('45 sec');
    expect(formatDuration(23 * 60_000)).toBe('23 min');
    expect(formatDuration(65 * 60_000)).toBe('1 h 5 min');
    expect(formatDuration(120 * 60_000)).toBe('2 h');
    expect(formatDuration(-5)).toBe('0 sec');
  });

  it('formats a stopwatch', () => {
    expect(formatStopwatch(0)).toBe('0:00');
    expect(formatStopwatch(247_000)).toBe('4:07');
    expect(formatStopwatch(3_847_000)).toBe('1:04:07');
  });

  it('formats clock times', () => {
    expect(formatTime(new Date(2030, 0, 1, 0, 5).toISOString())).toBe('12:05 am');
    expect(formatTime(new Date(2030, 0, 1, 12, 0).toISOString())).toBe('12:00 pm');
    expect(formatTime(new Date(2030, 0, 1, 21, 42).toISOString())).toBe('9:42 pm');
  });

  it('names hours', () => {
    expect(formatHour(0)).toBe('midnight');
    expect(formatHour(24)).toBe('midnight');
    expect(formatHour(12)).toBe('noon');
    expect(formatHour(21)).toBe('9 pm');
  });

  it('says today and yesterday', () => {
    expect(relativeDay('2030-01-10', '2030-01-10')).toBe('Today');
    expect(relativeDay('2030-01-09', '2030-01-10')).toBe('Yesterday');
  });
});
