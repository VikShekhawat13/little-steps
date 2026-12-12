import { addAge, dayOf, formatAge, formatDuration, formatHour, formatStopwatch, formatTime, relativeDay, timeOf, toTimestamp } from '../dates';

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

describe('ages', () => {
  it('adds weeks, months and years by the calendar', () => {
    expect(addAge('2030-01-31', 'P6W')).toBe('2030-03-14');
    expect(addAge('2030-01-31', 'P1M')).toBe('2030-02-28');
    expect(addAge('2028-02-29', 'P1Y')).toBe('2029-02-28');
    expect(addAge('2030-11-30', 'P9M')).toBe('2031-08-30');
    expect(() => addAge('2030-01-01', '6 weeks')).toThrow();
  });

  it('says a baby’s age the way parents do', () => {
    expect(formatAge('2030-01-10', '2030-01-10')).toBe('Born today');
    expect(formatAge('2030-01-10', '2030-01-11')).toBe('1 day');
    expect(formatAge('2030-01-10', '2030-01-24')).toBe('2 weeks');
    expect(formatAge('2030-01-10', '2030-04-09')).toBe('12 weeks');
    expect(formatAge('2030-01-10', '2030-04-10')).toBe('3 months');
    expect(formatAge('2030-01-10', '2031-03-09')).toBe('1 year 1 month');
    expect(formatAge('2030-01-31', '2030-04-30')).toBe('3 months');
  });

  it('joins and splits a local day and time', () => {
    const ts = toTimestamp('2030-05-06', '07:05');
    expect(timeOf(ts)).toBe('07:05');
    expect(dayOf(ts)).toBe('2030-05-06');
  });
});
