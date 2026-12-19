import { getDatabase } from '@/db/client';
import { insertRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { useSettings } from '@/features/settings/store';
import type { ShareKind } from './kinds';

type Copy = { id: string; kind: ShareKind; at: string; value: number | null; detail: string | null };

/** On a new phone, after the parent said who they are: what they had shared comes back from the backup as their own. */
export async function adoptShared(personId: string) {
  const { db } = getDatabase();
  const rows = await db.getAllAsync<Copy>('SELECT id, kind, at, value, detail FROM parent_entry WHERE person_id = ? AND deleted_at IS NULL', [personId]);
  if (!rows.length) return;
  const householdId = await currentHouseholdId();
  for (const r of rows) {
    const table = r.kind === 'mood' ? 'journal_entry' : 'my_entry';
    if (await db.getFirstAsync(`SELECT id FROM ${table} WHERE id = ?`, [r.id])) continue;
    if (r.kind === 'mood') await insertRow('journal_entry', householdId, { at: r.at, mood: r.value, note: null }, r.id);
    else await insertRow('my_entry', householdId, { kind: r.kind, at: r.at, value: r.value, detail: r.detail }, r.id);
  }
  const s = useSettings.getState();
  await s.set('meShare', [...new Set([...s.meShare, ...rows.map((r) => r.kind)])]);
}
