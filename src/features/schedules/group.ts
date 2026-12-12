import { formatDate } from '@/lib/dates';
import type { ScheduleItem } from './repo';

export type ScheduleGroup = { key: string; title: string; date: string | null; items: ScheduleItem[] };

/** Puts items that share a time ("6 weeks") under one heading, in date order. */
export function groupByTime(items: ScheduleItem[]): ScheduleGroup[] {
  const groups = new Map<string, ScheduleGroup>();
  for (const i of items) {
    // A date the parents picked themselves wins over the usual time.
    const own = !!i.due_date || !i.when_label;
    const title = own ? (i.date ? formatDate(i.date, { weekday: true }) : 'No date yet') : i.when_label!;
    const key = `${title}|${i.date ?? ''}`;
    const g = groups.get(key) ?? { key, title, date: own ? null : i.date, items: [] };
    g.items.push(i);
    groups.set(key, g);
  }
  return [...groups.values()];
}

/** Splits a list into what its usual time has come for, what is ahead, and what is settled. */
export function splitSchedule(items: ScheduleItem[], today: string) {
  const open = items.filter((i) => i.status === 'planned');
  return {
    started: open.filter((i) => i.date != null && i.date < today),
    ahead: open.filter((i) => i.date == null || i.date >= today),
    settled: items.filter((i) => i.status !== 'planned'),
  };
}
