import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { copyMood, dropMood } from '@/features/me/repo';
import { track } from '@/features/analytics/usage';

export type JournalEntry = { id: string; at: string; mood: number | null; note: string | null };

/** Only names and faces. Moods are never scored, averaged or judged. */
export const MOODS = [
  { value: '5', label: 'Great', emoji: '😄' },
  { value: '4', label: 'Good', emoji: '🙂' },
  { value: '3', label: 'Okay', emoji: '😐' },
  { value: '2', label: 'Low', emoji: '😔' },
  { value: '1', label: 'Really hard', emoji: '😢' },
] as const;
export type MoodValue = (typeof MOODS)[number]['value'];
export const moodOf = (m: number | null) => MOODS.find((x) => x.value === String(m)) ?? null;

const tidy = (mood: number | null, note: string) => ({ mood, note: note.trim() || null });

export async function addEntry(mood: number | null, note: string) {
  const at = new Date().toISOString();
  const id = await insertRow('journal_entry', await currentHouseholdId(), { at, ...tidy(mood, note) });
  await copyMood({ id, at, mood });
  track('feature_used', { feature: 'journal', action: 'saved' });
}
export async function updateEntry(entry: Pick<JournalEntry, 'id' | 'at'>, mood: number | null, note: string) {
  await updateRow('journal_entry', entry.id, tidy(mood, note));
  await copyMood({ id: entry.id, at: entry.at, mood });
}
export async function deleteEntry(id: string) {
  await softDeleteRow('journal_entry', id);
  await dropMood(id);
}

export function useJournal() {
  return useQuery(['journal_entry'], ({ db }) =>
    db.getAllAsync<JournalEntry>('SELECT id, at, mood, note FROM journal_entry WHERE deleted_at IS NULL ORDER BY at DESC LIMIT 300')
  );
}
