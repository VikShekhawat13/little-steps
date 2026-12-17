/** When a visit counts as past, and the time a new visit starts with. Pure, so it can be tested. */

const HOUR = 3_600_000;

/** A visit stays "coming up" until an hour after it starts: it may still be going on. */
export function visitIsOver(startsAt: string, now = Date.now()): boolean {
  const t = Date.parse(startsAt);
  return !Number.isNaN(t) && t + HOUR <= now;
}

/**
 * The date and time a new visit starts with: today at 10:00, or tomorrow at 10:00 once that has passed,
 * so a new visit isn't already in the past.
 */
export function defaultVisitStart(now: Date = new Date()): { date: string; time: string } {
  const day = new Date(now);
  if (now.getHours() >= 10) day.setDate(day.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`, time: '10:00' };
}

/** A reminder this long before the visit would already be in the past. */
export function reminderTooLate(startsAt: string, minutesBefore: number | null, now = Date.now()): boolean {
  if (minutesBefore == null) return false;
  const t = Date.parse(startsAt);
  return !Number.isNaN(t) && t - minutesBefore * 60_000 <= now;
}

/** Why no reminder will come for this visit, or null when it will (or none was asked for). */
export function reminderNote(startsAt: string, minutesBefore: number | null, now = Date.now()): string | null {
  const t = Date.parse(startsAt);
  if (Number.isNaN(t)) return null;
  if (t <= now) return 'This time has already passed, so there’s no reminder for it.';
  if (reminderTooLate(startsAt, minutesBefore, now)) return 'That’s already past for this visit, so no reminder will come. Pick a shorter one.';
  return null;
}
