import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { myId } from '@/features/people/repo';
import { track } from '@/features/analytics/usage';

export type Letter = { id: string; at: string; author: string; body: string; shared: number };

/** Longer than a note, because a letter is a keepsake and not a record. */
export const LETTER_MAX = 1000;

const tableOf = (shared: boolean) => (shared ? 'letter' : 'my_letter');

/** Letters a parent keeps to themself are in their own table, which never syncs. Sharing one moves it. */
export async function saveLetter(existing: Letter | null, body: string, shared: boolean) {
  const text = body.trim();
  if (existing && !!existing.shared === shared) return updateRow(tableOf(shared), existing.id, { body: text });
  await insertRow(tableOf(shared), await currentHouseholdId(), {
    at: existing?.at ?? new Date().toISOString(),
    author: existing?.author ?? (await myId()),
    body: text,
  });
  if (existing) await deleteLetter(existing);
  else track('feature_used', { feature: 'letters', action: 'saved' });
}

/** The words are cleared too, so a letter that was shared doesn't stay behind on the other phone. */
export async function deleteLetter(letter: Pick<Letter, 'id' | 'shared'>) {
  const table = tableOf(!!letter.shared);
  await updateRow(table, letter.id, { body: '' });
  await softDeleteRow(table, letter.id);
}

export function useLetters() {
  return useQuery(['letter', 'my_letter'], ({ db }) =>
    db.getAllAsync<Letter>(
      `SELECT id, at, author, body, 1 AS shared FROM letter WHERE deleted_at IS NULL
       UNION ALL SELECT id, at, author, body, 0 AS shared FROM my_letter WHERE deleted_at IS NULL
       ORDER BY at DESC`
    )
  );
}
