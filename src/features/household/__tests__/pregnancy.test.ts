import { dueDateFromLmp, pregnancyProgress } from '../pregnancy';

describe('pregnancy math', () => {
  it('due date is 280 days after last period', () => {
    expect(dueDateFromLmp('2030-01-01')).toBe('2030-10-08');
  });

  it('counts completed weeks and days', () => {
    // Due 2030-10-08 → LMP 2030-01-01. 2030-08-21 is 232 days after LMP.
    const p = pregnancyProgress('2030-10-08', '2030-08-21');
    expect(p.weeks).toBe(33);
    expect(p.days).toBe(1);
    expect(p.daysToGo).toBe(48);
    expect(p.trimester).toBe(3);
    expect(p.nextWeekStarts).toBe('2030-08-27');
  });

  it('handles past due and early dates', () => {
    expect(pregnancyProgress('2030-10-08', '2030-10-12').daysToGo).toBe(-4);
    const early = pregnancyProgress('2030-10-08', '2029-12-01');
    expect(early.weeks).toBe(0);
    expect(early.fraction).toBe(0);
  });

  it('crosses daylight-saving and month ends safely', () => {
    expect(pregnancyProgress('2027-03-31', '2027-03-01').daysToGo).toBe(30);
  });
});
