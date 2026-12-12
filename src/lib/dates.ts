/** Calendar dates are stored as local 'YYYY-MM-DD' strings; timestamps as ISO UTC strings. */

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Adds an age like 'P6W', 'P9M' or 'P5Y'. Months and years follow the calendar (31 Jan + 1 month = end of Feb). */
export function addAge(iso: string, age: string): string {
  const m = /^P(\d+)([DWMY])$/.exec(age);
  if (!m) throw new Error(`Bad age: ${age}`);
  const n = Number(m[1]);
  if (m[2] === 'D') return addDays(iso, n);
  if (m[2] === 'W') return addDays(iso, n * 7);
  const d = parseISODate(iso);
  const months = m[2] === 'Y' ? n * 12 : n;
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), last));
  return toISODate(target);
}

/** A baby's age in the way parents say it: "3 days", "5 weeks", "4 months", "1 year 2 months". */
export function formatAge(birthDate: string, on: string = today()): string {
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  const days = daysBetween(birthDate, on);
  if (days < 0) return 'Not born yet';
  if (days === 0) return 'Born today';
  if (days < 14) return plural(days, 'day');
  const a = parseISODate(birthDate);
  const b = parseISODate(on);
  let months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  if (addAge(birthDate, `P${Math.max(0, months)}M`) > on) months -= 1;
  if (months < 3) return plural(Math.floor(days / 7), 'week');
  if (months < 12) return plural(months, 'month');
  const rest = months % 12;
  return plural(Math.floor(months / 12), 'year') + (rest ? ` ${plural(rest, 'month')}` : '');
}

/** Joins a local day and a local clock time ('HH:MM') into a timestamp. */
export function toTimestamp(day: string, time: string): string {
  const [h, m] = time.split(':').map(Number);
  const d = parseISODate(day);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

/** Local 'HH:MM' of a timestamp. */
export function timeOf(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Whole calendar days from `a` to `b` (positive if b is later). DST-safe. */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

export function today(): string {
  return toISODate(new Date());
}

export function formatDate(iso: string, opts: { weekday?: boolean; year?: boolean } = {}): string {
  return parseISODate(iso).toLocaleDateString('en-IN', {
    weekday: opts.weekday ? 'short' : undefined,
    day: 'numeric',
    month: 'short',
    year: opts.year === false ? undefined : 'numeric',
  });
}

/** Local calendar day ('YYYY-MM-DD') of an ISO timestamp. */
export function dayOf(isoTimestamp: string): string {
  return toISODate(new Date(isoTimestamp));
}

/** Local clock time of an ISO timestamp, e.g. "9:42 pm". */
export function formatTime(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
}

/** "Today", "Yesterday" or a short date for an ISO day. */
export function relativeDay(iso: string, ref: string = today()): string {
  const diff = daysBetween(iso, ref);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  return formatDate(iso, { weekday: true, year: false });
}

/** Elapsed time for humans: "45 sec", "23 min", "1 h 5 min". */
export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  if (totalSec < 60) return `${totalSec} sec`;
  const totalMin = Math.round(totalSec / 60);
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Stopwatch display: "4:07" or "1:04:07". */
export function formatStopwatch(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = String(totalSec % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** "9 pm", "12 am" … for an hour of the day (0–24). */
export function formatHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return 'midnight';
  if (h === 12) return 'noon';
  return `${h % 12} ${h < 12 ? 'am' : 'pm'}`;
}

export function greeting(hour: number = new Date().getHours()): string {
  if (hour < 5) return 'Up late?';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
