import type { LocalReminder } from '@/lib/notifications';

/**
 * Kind notes that offer to add details later. Rules (docs/ARCHITECTURE.md, "Details later"):
 * - the entry already counts; a note only offers, and each entry is asked about once
 * - several entries share one note, at most two a day, none in quiet hours
 * - after three notes in a row without an answer they stop by themselves
 * - the words never say forgot, missing, incomplete or overdue, and never what was logged or for whom
 */
export const MAX_A_DAY = 2;
export const STOP_AFTER = 3;

export type DetailOptions = { delayMin: number; quietFrom: number; quietTo: number };
export type DetailPlan = LocalReminder & { ids: string[] };

const isQuiet = (d: Date, o: DetailOptions) => d.getHours() >= o.quietFrom || d.getHours() < o.quietTo;
function quietEnd(d: Date, o: DetailOptions): Date {
  const end = new Date(d);
  end.setHours(o.quietTo, 0, 0, 0);
  if (end <= d) end.setDate(end.getDate() + 1);
  return end;
}
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** The next note for what is waiting, or null. `sent` are the times of earlier notes. */
export function planDetails(waiting: { id: string; savedAt: string }[], sent: Date[], o: DetailOptions, now: Date): DetailPlan | null {
  if (!waiting.length) return null;
  const saved = waiting.map((w) => new Date(w.savedAt));
  const first = new Date(Math.min(...saved.map((d) => d.getTime())) + o.delayMin * 60_000);
  // Never at once: opening the app late must not set one off.
  let at = first > now ? first : new Date(now.getTime() + 10 * 60_000);
  let morning = false;
  if (isQuiet(at, o)) {
    at = quietEnd(at, o);
    morning = true;
  }
  while (sent.filter((s) => sameDay(s, at)).length >= MAX_A_DAY) {
    const next = new Date(at);
    next.setHours(23, 59, 0, 0);
    at = quietEnd(next, o);
    morning = true;
  }
  const ids = waiting.map((w) => w.id);
  const url = ids.length === 1 ? `/care/baby-log?id=${ids[0]}` : '/care/details';
  if (morning) {
    const words = saved.some((d) => isQuiet(d, o)) ? 'Last night is saved. Anything to add?' : 'Yesterday is saved. Anything to add?';
    return { at, ids, url, title: 'Good morning', body: words };
  }
  if (ids.length === 1) return { at, ids, url, title: 'Nicely done', body: 'Want to add a little detail? It can wait too.' };
  return { at, ids, url, title: `You caught ${ids.length} moments today`, body: 'Add a detail or two if you like.' };
}

/** After a visit to baby's doctor: there may be something new to write down. */
export function planAfterVisits(visits: { starts_at: string; kind: string }[], o: DetailOptions, now: Date): LocalReminder[] {
  return visits
    .filter((v) => v.kind === 'baby')
    .map((v) => {
      const at = new Date(Date.parse(v.starts_at) + 3 * 3_600_000);
      return isQuiet(at, o) ? quietEnd(at, o) : at;
    })
    .filter((at) => at > now)
    .sort((a, b) => a.getTime() - b.getTime())
    .slice(0, 5)
    .map((at) => ({ at, title: 'Hope the visit went well', body: 'If you have new measurements, there’s a place for them.', url: '/care/growth' }));
}

/** Reminders a parent set for feeds and medicine. They also come at night. The words never say what for. */
export function planSetReminders(
  feeds: string[],
  medicines: { id: string; at: string; hours: number; again: boolean }[],
  feedMinutes: number | null,
  now: Date
): LocalReminder[] {
  const words = { title: 'The reminder you set', body: 'Open Little Steps to see it.' };
  const out: LocalReminder[] = [];
  if (feedMinutes) {
    for (const f of feeds) {
      const at = new Date(Date.parse(f) + feedMinutes * 60_000);
      // Twins fed together need one reminder, not two.
      if (at > now && !out.some((x) => Math.abs(x.at.getTime() - at.getTime()) < 15 * 60_000)) out.push({ ...words, at, url: '/kicks', category: 'feed', data: { feed: true } });
    }
  }
  for (const m of medicines) {
    const at = new Date(Date.parse(m.at) + m.hours * 3_600_000);
    // Someone already logged the next one.
    if (at > now && !m.again) out.push({ ...words, at, url: `/care/baby-log?id=${m.id}`, category: 'medicine', data: { logId: m.id } });
  }
  return out;
}
