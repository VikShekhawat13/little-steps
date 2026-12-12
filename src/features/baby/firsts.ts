import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';

export type First = { id: string; child_id: string; title: string; template_ref: string | null; happened_on: string; note: string | null };
export type FirstInput = Omit<First, 'id'>;

const COLS = 'id, child_id, title, template_ref, happened_on, note';
const tidy = (x: FirstInput) => ({ ...x, title: x.title.trim(), note: x.note?.trim() || null });

export const createFirst = async (x: FirstInput) => insertRow('milestone', await currentHouseholdId(), tidy(x));
export const updateFirst = (id: string, x: FirstInput) => updateRow('milestone', id, tidy(x));
export const deleteFirst = (id: string) => softDeleteRow('milestone', id);

/** Newest first. */
export function useFirsts(childId: string | undefined) {
  return useQuery(
    ['milestone'],
    async ({ db }) =>
      childId ? db.getAllAsync<First>(`SELECT ${COLS} FROM milestone WHERE child_id = ? AND deleted_at IS NULL ORDER BY happened_on DESC, created_at DESC`, [childId]) : [],
    [childId]
  );
}
