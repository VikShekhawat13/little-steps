import type { CategoryId } from '@/features/notify/kinds';
import { addDays, formatTime, parseISODate, relativeDay, dayOf, toISODate } from '@/lib/dates';

export type PlannedReminder = { at: Date; title: string; body: string; url?: string; category?: CategoryId; data?: Record<string, unknown> };

type Visit = { id?: string; starts_at: string; reminder_minutes: number | null };
type Due = { date: string | null; status: string };

/** Android and iOS both limit how many alarms an app may keep; the rest are planned as these pass. */
const MAX_VISITS = 30;
const MAX_DAYS = 20;

/**
 * Works out which notifications to set. The words stay general on purpose: a lock screen can be read
 * by anyone, so the kind of visit, the place and the vaccine name never appear.
 */
export function planReminders(visits: Visit[], items: Due[], now: Date): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const v of visits) {
    if (v.reminder_minutes == null) continue;
    const start = new Date(v.starts_at);
    const at = new Date(start.getTime() - v.reminder_minutes * 60_000);
    if (at <= now) continue;
    out.push({
      at,
      title: 'You have a visit coming up',
      body: `${relativeDay(dayOf(v.starts_at), toISODate(at))} at ${formatTime(v.starts_at)}. Open Little Steps for your questions.`,
      ...(v.id ? { url: `/care/visit?id=${v.id}`, category: 'visitsoon' as const, data: { visitId: v.id } } : {}),
    });
  }
  out.sort((a, b) => a.at.getTime() - b.at.getTime());
  out.length = Math.min(out.length, MAX_VISITS);

  const days = new Map<string, number>();
  for (const i of items) if (i.status === 'planned' && i.date) days.set(i.date, (days.get(i.date) ?? 0) + 1);
  const upcoming = [...days.keys()].sort().flatMap((day) => {
    // A week ahead, at 9 am, so there is time to book.
    const at = parseISODate(addDays(day, -7));
    at.setHours(9, 0, 0, 0);
    return at > now
      ? [{ at, title: 'Coming up next week', body: 'Something on your vaccines and tests list is due soon. Open Little Steps to see it.', url: '/calendar', category: 'dueweek' as const }]
      : [];
  });
  return [...out, ...upcoming.slice(0, MAX_DAYS)];
}
