import { useQuery } from '@/db/useQuery';
import { parseISODate, today } from '@/lib/dates';

const LIT_BY = ['movement_event', 'contraction', 'letter', 'my_letter', 'journal_entry', 'my_entry', 'baby_log', 'baby_note', 'growth', 'milestone', 'baby_name', 'appointment'];

/** How many things were noted today, on either phone. Only a number: what they are doesn't matter here. */
export function useLightsToday(): number {
  const day = today();
  const { data } = useQuery(
    LIT_BY,
    async ({ db }) => {
      const from = parseISODate(day).toISOString();
      const sql = LIT_BY.map((t) => `SELECT COUNT(*) AS n FROM ${t} WHERE deleted_at IS NULL AND created_at >= ?1`).join(' UNION ALL ');
      const rows = await db.getAllAsync<{ n: number }>(sql, [from]);
      return rows.reduce((sum, r) => sum + r.n, 0);
    },
    [day]
  );
  return data ?? 0;
}
