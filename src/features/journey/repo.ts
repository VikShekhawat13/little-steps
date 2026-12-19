import { useQuery } from '@/db/useQuery';
import { kindOf } from '@/features/appointments/kinds';
import { describeGrowth, type Growth } from '@/features/baby/growth';
import { firstEmoji } from '@/features/baby/labels';
import type { Child } from '@/features/household/repo';
import { listMovementTimesSince } from '@/features/kicks/repo';
import type { Entry } from '@/features/me/stats';
import { addDays, dayOf, parseISODate, today } from '@/lib/dates';
import { PREGNANCY_DAYS } from '@/features/household/pregnancy';
import { getDatabase } from '@/db/client';
import { bornTogether, pregnancyOf, type JourneyData, type JourneyLog, type Moment } from './journey';

export type Journey = { data: JourneyData; babies: Child[]; birth: string; dueDate: string | null };

const TABLES = ['pregnancy', 'child', 'kick_session', 'movement_event', 'contraction', 'appointment', 'letter', 'my_letter', 'milestone', 'growth', 'baby_log', 'my_entry', 'journal_entry'];

/**
 * Everything the story is made of, read on this phone. `mine` is only ever this parent's own entries.
 * Letters and journal entries come without their words.
 */
export async function loadJourney(children: Child[], withLogs: boolean): Promise<Journey | null> {
  if (!children.length) return null;
  const { db } = getDatabase();
  const babies = bornTogether(children);
  const birth = babies[0].birth_date;
  const pregnancies = await db.getAllAsync<{ due_date: string }>('SELECT due_date FROM pregnancy WHERE deleted_at IS NULL ORDER BY created_at DESC');
  const dueDate = pregnancyOf(pregnancies, birth)?.due_date ?? null;
  const fromDay = dueDate ? addDays(dueDate, -PREGNANCY_DAYS) : birth;
  const from = parseISODate(fromDay).toISOString();
  const now = new Date().toISOString();
  const ids = babies.map((b) => b.id);
  const marks = ids.map(() => '?').join(', ');
  const names = babies.length > 1 ? 'your babies' : babies[0].nickname;

  const [kicks, contractions, visits, letters, firsts, growth, logs, mine] = await Promise.all([
    dueDate ? listMovementTimesSince(fromDay) : [],
    db.getAllAsync<{ started_at: string }>('SELECT started_at FROM contraction WHERE deleted_at IS NULL AND started_at >= ?', [from]),
    db.getAllAsync<{ id: string; starts_at: string; kind: string; title: string }>(
      'SELECT id, starts_at, kind, title FROM appointment WHERE deleted_at IS NULL AND starts_at >= ? AND starts_at <= ?',
      [from, now]
    ),
    db.getAllAsync<{ id: string; at: string }>(
      'SELECT id, at FROM letter WHERE deleted_at IS NULL AND at >= ?1 UNION ALL SELECT id, at FROM my_letter WHERE deleted_at IS NULL AND at >= ?1',
      [from]
    ),
    db.getAllAsync<{ id: string; title: string; template_ref: string | null; happened_on: string }>(
      `SELECT id, title, template_ref, happened_on FROM milestone WHERE deleted_at IS NULL AND child_id IN (${marks})`,
      ids
    ),
    db.getAllAsync<Growth>(`SELECT * FROM growth WHERE deleted_at IS NULL AND child_id IN (${marks})`, ids),
    withLogs ? db.getAllAsync<JourneyLog>(`SELECT kind, method, at, ended_at FROM baby_log WHERE deleted_at IS NULL AND child_id IN (${marks})`, ids) : [],
    db.getAllAsync<Entry>(
      `SELECT id, kind, at, value, detail FROM my_entry WHERE deleted_at IS NULL AND at >= ?1
       UNION ALL SELECT id, 'mood' AS kind, at, mood AS value, NULL AS detail FROM journal_entry WHERE deleted_at IS NULL AND mood IS NOT NULL AND at >= ?1`,
      [from]
    ),
  ]);

  const dated: Moment[] = [
    ...visits.map((v): Moment => ({ id: v.id, kind: 'visit', ref: v.id, day: dayOf(v.starts_at), emoji: kindOf(v.kind).emoji, title: v.title })),
    ...letters.map((l): Moment => ({ id: l.id, kind: 'letter', ref: l.id, day: dayOf(l.at), emoji: '💌', title: `A letter to ${names}` })),
    ...firsts.map((f): Moment => ({ id: f.id, kind: 'first', ref: f.id, day: f.happened_on, emoji: firstEmoji(f.template_ref), title: f.title })),
    ...growth.flatMap((g): Moment[] => (describeGrowth(g) ? [{ id: g.id, kind: 'growth', ref: g.child_id, day: g.measured_on, emoji: '📏', title: describeGrowth(g) }] : [])),
  ].filter((m) => m.day <= today());
  return { data: { kicks, contractions: contractions.map((c) => c.started_at), dated, logs, mine }, babies, birth, dueDate };
}

/** `withLogs` also reads every feed, nappy and sleep, which only the whole story needs. */
export function useJourney(children: Child[], withLogs: boolean) {
  return useQuery(TABLES, () => loadJourney(children, withLogs), [children, withLogs, today()]);
}
