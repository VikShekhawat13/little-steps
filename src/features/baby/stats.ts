import { addDays, parseISODate } from '@/lib/dates';
import type { BabyLog } from './repo';

type Row = Pick<BabyLog, 'kind' | 'at' | 'ended_at'>;

/** Counts for one local day. Sleep is the time that fell inside that day. Describes, never interprets. */
export function daySummary(logs: Row[], day: string, now: number) {
  const start = parseISODate(day).getTime();
  const end = parseISODate(addDays(day, 1)).getTime();
  const inDay = (x: Row) => Date.parse(x.at) >= start && Date.parse(x.at) < end;
  let sleepMs = 0;
  for (const x of logs) {
    if (x.kind !== 'sleep') continue;
    const from = Math.max(start, Date.parse(x.at));
    const to = Math.min(end, x.ended_at ? Date.parse(x.ended_at) : now);
    if (to > from) sleepMs += to - from;
  }
  return {
    feeds: logs.filter((x) => x.kind === 'feed' && inDay(x)).length,
    nappies: logs.filter((x) => x.kind === 'nappy' && inDay(x)).length,
    medicines: logs.filter((x) => x.kind === 'medicine' && inDay(x)).length,
    sleepMs,
  };
}
