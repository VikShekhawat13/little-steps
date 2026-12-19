/**
 * A parent's own entries. `my_entry` (and the mood journal) is the original and never leaves this phone.
 * For each kind the parent shares, a copy with the same id goes to `parent_entry`, which syncs to the other
 * parent and the encrypted backup. Of a mood only the face is copied, never the words.
 */
import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, softDeleteRows, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { myId } from '@/features/people/repo';
import { useSettings } from '@/features/settings/store';
import { parseISODate } from '@/lib/dates';
import type { MeKind, ShareKind } from './kinds';
import type { Entry } from './stats';

type Copy = { id: string; kind: ShareKind; at: string; value: number | null; detail: string | null };

const isShared = (kind: ShareKind) => useSettings.getState().meShare.includes(kind);

async function putCopy({ id, kind, at, value, detail }: Copy) {
  const { db } = getDatabase();
  const row = { person_id: await myId(), kind, at, value, detail };
  const there = await db.getFirstAsync('SELECT id FROM parent_entry WHERE id = ?', [id]);
  if (there) await updateRow('parent_entry', id, { ...row, deleted_at: null });
  else await insertRow('parent_entry', await currentHouseholdId(), row, id);
}

/** The number is cleared too, so it doesn't stay behind on the other phone. */
async function dropCopy(id: string) {
  const { db } = getDatabase();
  if (!(await db.getFirstAsync('SELECT id FROM parent_entry WHERE id = ? AND deleted_at IS NULL', [id]))) return;
  await updateRow('parent_entry', id, { value: null, detail: null });
  await softDeleteRow('parent_entry', id);
}

/** Called after a mood was saved, changed or deleted in the journal. */
export async function copyMood(entry: { id: string; at: string; mood: number | null }) {
  if (isShared('mood') && entry.mood != null) await putCopy({ id: entry.id, kind: 'mood', at: entry.at, value: entry.mood, detail: null });
  else await dropCopy(entry.id);
}
export const dropMood = dropCopy;

export type MeInput = { kind: MeKind; at: string; value: number; detail: string | null };

export async function addMe(x: MeInput): Promise<string> {
  const id = await insertRow('my_entry', await currentHouseholdId(), x);
  if (isShared(x.kind)) await putCopy({ id, ...x });
  return id;
}

export async function updateMe(id: string, x: MeInput) {
  await updateRow('my_entry', id, x);
  if (isShared(x.kind)) await putCopy({ id, ...x });
}

export async function deleteMe(id: string) {
  await softDeleteRow('my_entry', id);
  await dropCopy(id);
}

/** Starts or stops sharing one kind with the other parent. Everything noted so far goes along, or is taken back. */
export async function setMeShared(kind: ShareKind, on: boolean) {
  const { db } = getDatabase();
  const s = useSettings.getState();
  await s.set('meShare', on ? [...new Set([...s.meShare, kind])] : s.meShare.filter((k) => k !== kind));
  if (on) {
    const rows =
      kind === 'mood'
        ? await db.getAllAsync<Copy>("SELECT id, 'mood' AS kind, at, mood AS value, NULL AS detail FROM journal_entry WHERE deleted_at IS NULL AND mood IS NOT NULL")
        : await db.getAllAsync<Copy>('SELECT id, kind, at, value, detail FROM my_entry WHERE kind = ? AND deleted_at IS NULL', [kind]);
    for (const r of rows) await putCopy(r);
    return;
  }
  const mine = await db.getAllAsync<{ id: string }>('SELECT id FROM parent_entry WHERE kind = ? AND person_id = ? AND deleted_at IS NULL', [kind, await myId()]);
  for (const r of mine) await updateRow('parent_entry', r.id, { value: null, detail: null });
  await softDeleteRows('parent_entry', mine.map((r) => r.id));
}

/** This parent's entries from `fromDay`, newest first, moods included. */
export function useMyEntries(fromDay: string) {
  return useQuery(
    ['my_entry', 'journal_entry'],
    ({ db }) =>
      db.getAllAsync<Entry>(
        `SELECT id, kind, at, value, detail FROM my_entry WHERE deleted_at IS NULL AND at >= ?1
         UNION ALL SELECT id, 'mood' AS kind, at, mood AS value, NULL AS detail FROM journal_entry WHERE deleted_at IS NULL AND mood IS NOT NULL AND at >= ?1
         ORDER BY at DESC`,
        [parseISODate(fromDay).toISOString()]
      ),
    [fromDay]
  );
}

/** What the other parent chose to share. */
export function usePartnerEntries(fromDay: string) {
  const me = useSettings((s) => s.personId);
  return useQuery(
    ['parent_entry'],
    ({ db }) =>
      db.getAllAsync<Entry>('SELECT id, kind, at, value, detail FROM parent_entry WHERE deleted_at IS NULL AND person_id <> ? AND at >= ? ORDER BY at DESC', [
        me ?? '',
        parseISODate(fromDay).toISOString(),
      ]),
    [fromDay, me]
  );
}

/** One kind, newest first, for its page. */
export function useMeKind(kind: MeKind) {
  return useQuery(
    ['my_entry'],
    ({ db }) => db.getAllAsync<Entry>('SELECT id, kind, at, value, detail FROM my_entry WHERE kind = ? AND deleted_at IS NULL ORDER BY at DESC, created_at DESC LIMIT 200', [kind]),
    [kind]
  );
}
