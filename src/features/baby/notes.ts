import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import type { NoteKind } from './labels';

/** Things a doctor may ask about, as the parents noticed them. Stored and shown, never judged. */
export type BabyNote = {
  id: string;
  child_id: string;
  kind: NoteKind;
  at: string;
  value: number | null;
  unit: '°C' | '°F' | null;
  minutes: number | null;
  note: string | null;
};
export type BabyNoteInput = Omit<BabyNote, 'id'>;

const COLS = 'id, child_id, kind, at, value, unit, minutes, note';
const tidy = (x: BabyNoteInput) => ({ ...x, note: x.note?.trim() || null, unit: x.value == null ? null : x.unit });

export const createNote = async (x: BabyNoteInput) => insertRow('baby_note', await currentHouseholdId(), tidy(x));
export const updateNote = (id: string, x: BabyNoteInput) => updateRow('baby_note', id, tidy(x));
export const deleteNote = (id: string) => softDeleteRow('baby_note', id);

/** Only catches a wrong unit or a typing slip. It says nothing about the baby. */
export const temperatureLooksTyped = (value: number, unit: '°C' | '°F') => (unit === '°C' ? value >= 25 && value <= 45 : value >= 77 && value <= 113);

/** Newest first, optionally only from a moment on. */
export function useBabyNotes(childId: string | undefined, from: string | null = null, limit = 200) {
  return useQuery(
    ['baby_note'],
    async ({ db }) =>
      childId
        ? db.getAllAsync<BabyNote>(`SELECT ${COLS} FROM baby_note WHERE child_id = ? AND deleted_at IS NULL AND at >= ? ORDER BY at DESC LIMIT ?`, [
            childId,
            from ?? '',
            limit,
          ])
        : [],
    [childId, from, limit]
  );
}

export function useBabyNote(id: string | undefined) {
  return useQuery(['baby_note'], async ({ db }) => (id ? db.getFirstAsync<BabyNote>(`SELECT ${COLS} FROM baby_note WHERE id = ? AND deleted_at IS NULL`, [id]) : null), [id]);
}
