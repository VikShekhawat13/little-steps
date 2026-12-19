import { bars, dayValue, lastDays, moodCounts, moodDays, periodStart, type Entry } from '../stats';
import { activityOf, meLooksTyped, valueText } from '../kinds';

const at = (day: string, time = '09:00') => new Date(`${day}T${time}:00`).toISOString();
let n = 0;
const e = (kind: string, day: string, value: number | null, time?: string): Entry => ({ id: `${++n}`, kind, at: at(day, time), value, detail: null });
const day = '2031-03-31';

it('adds up a day, but takes the last weight', () => {
  const list = [e('water', day, 1), e('water', day, 2, '20:00'), e('weight', day, 61000, '20:00'), e('weight', day, 60500, '07:00')];
  expect(dayValue('water', list, day)).toBe(3);
  expect(dayValue('weight', list, day)).toBe(61000);
  expect(dayValue('sleep', list, day)).toBeNull();
});

it('keeps days without a note as gaps, and out of the averages', () => {
  const list = [e('sleep', day, 480), e('sleep', '2031-03-29', 360)];
  expect(bars('sleep', list, day, 'week').map((b) => b.value)).toEqual([null, null, null, null, 360, null, 480]);
  const month = bars('sleep', list, day, 'month');
  expect(month.map((b) => b.value)).toEqual([null, null, null, 420]);
});

it('shows six different months, also from the 31st', () => {
  const all = bars('activity', [e('activity', '2031-02-10', 30)], day, 'all');
  expect(new Set(all.map((b) => b.name)).size).toBe(6);
  expect(all[4].value).toBe(30);
  expect(all[0].key).toBe(periodStart(day, 'all'));
});

it('shows moods day by day and counts them, without any average', () => {
  const days = moodDays([e('mood', day, 1, '08:00'), e('mood', day, 4, '21:00'), e('mood', '2031-03-30', 4)], lastDays(day, 3));
  expect(days.map((d) => d.mood)).toEqual([null, 4, 4]);
  expect(moodCounts(days)).toEqual([{ mood: 4, days: 2 }]);
});

it('reads well, and copes with an activity from a newer version', () => {
  expect([valueText('weight', 60500), valueText('sleep', 400), valueText('water', 1), valueText('activity', 45)]).toEqual(['60.5 kg', '6 h 40 min', '1 glass', '45 min']);
  expect(activityOf('from-a-newer-app').value).toBe('other');
  expect([meLooksTyped('weight', 605), meLooksTyped('weight', 60500)]).toEqual([false, true]);
});
