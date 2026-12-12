import { planReminders } from '../plan';

const at = (d: number, h: number, m = 0) => new Date(2030, 0, d, h, m);

describe('planReminders', () => {
  const now = at(10, 12);

  it('reminds before a visit, without saying what it is for', () => {
    const [r] = planReminders([{ starts_at: at(12, 10, 30).toISOString(), reminder_minutes: 1440 }], [], now);
    expect(r.at).toEqual(at(11, 10, 30));
    expect(r.body).toContain('Tomorrow at 10:30 am');
    expect(r.title).toBe('You have a visit coming up');
  });

  it('skips visits without a reminder and reminders already in the past', () => {
    const visits = [
      { starts_at: at(12, 10).toISOString(), reminder_minutes: null },
      { starts_at: at(10, 13).toISOString(), reminder_minutes: 120 },
    ];
    expect(planReminders(visits, [], now)).toEqual([]);
  });

  it('sends one note a week ahead for everything due on the same day', () => {
    const items = [
      { date: '2030-01-25', status: 'planned' },
      { date: '2030-01-25', status: 'planned' },
      { date: '2030-01-26', status: 'done' },
      { date: '2030-01-12', status: 'planned' },
      { date: null, status: 'planned' },
    ];
    const plan = planReminders([], items, now);
    expect(plan).toHaveLength(1);
    expect(plan[0].at).toEqual(at(18, 9));
  });

  it('keeps the soonest when there are too many', () => {
    const visits = Array.from({ length: 40 }, (_, i) => ({ starts_at: new Date(2030, 1, 40 - i, 9).toISOString(), reminder_minutes: 60 }));
    const plan = planReminders(visits, [], now);
    expect(plan).toHaveLength(30);
    expect(plan[0].at).toEqual(new Date(2030, 1, 1, 8));
  });
});
