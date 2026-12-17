import { defaultVisitStart, reminderNote, reminderTooLate, visitIsOver } from '../timing';

const now = Date.parse('2026-12-16T12:15:00');

it('keeps a visit coming up until an hour after it starts', () => {
  expect(visitIsOver(new Date('2026-12-16T11:30:00').toISOString(), now)).toBe(false);
  expect(visitIsOver(new Date('2026-12-16T10:00:00').toISOString(), now)).toBe(true);
  expect(visitIsOver(new Date('2026-12-17T10:00:00').toISOString(), now)).toBe(false);
});

it('starts a new visit tomorrow once 10:00 has passed today', () => {
  expect(defaultVisitStart(new Date('2026-12-16T09:30:00'))).toEqual({ date: '2026-12-16', time: '10:00' });
  expect(defaultVisitStart(new Date('2026-12-16T12:15:00'))).toEqual({ date: '2026-12-17', time: '10:00' });
  expect(defaultVisitStart(new Date('2026-12-31T18:00:00'))).toEqual({ date: '2027-01-01', time: '10:00' });
});

it('spots a reminder that would already be past', () => {
  const later = new Date('2026-12-16T15:00:00').toISOString();
  expect(reminderTooLate(later, 60, now)).toBe(false);
  expect(reminderTooLate(later, 1440, now)).toBe(true);
  expect(reminderTooLate(later, null, now)).toBe(false);
});

it('explains when a visit gets no reminder', () => {
  expect(reminderNote(new Date('2026-12-16T10:00:00').toISOString(), 60, now)).toMatch(/already passed/);
  expect(reminderNote(new Date('2026-12-16T15:00:00').toISOString(), 1440, now)).toMatch(/shorter/);
  expect(reminderNote(new Date('2026-12-18T10:00:00').toISOString(), 1440, now)).toBeNull();
});
