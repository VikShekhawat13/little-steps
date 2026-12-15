import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRows, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { nameKey, placesUsed, tidyName, type Answer, type BabyName } from './names';
import { track } from '@/features/analytics/usage';

export async function listNames(): Promise<BabyName[]> {
  const { db } = getDatabase();
  return db.getAllAsync<BabyName>(
    'SELECT id, name, reason, suggested_by, answer, answer_by, answered_at, created_at FROM baby_name WHERE deleted_at IS NULL ORDER BY created_at, id'
  );
}

/** The same name can be in two rows when both parents added it without internet. They are always changed together. */
async function sameName(name: string): Promise<BabyName[]> {
  const key = nameKey(name);
  return (await listNames()).filter((r) => nameKey(r.name) === key);
}

/** Suggesting a name the other parent already suggested is a yes to it, and takes no place. */
export async function suggestName(by: string, name: string, reason: string, places = Infinity): Promise<'sent' | 'match' | 'already' | 'full'> {
  const rows = await sameName(name);
  if (rows.length) {
    if (rows.some((r) => r.suggested_by === by) || rows.some((r) => r.answer === 'love')) return 'already';
    await answerName(rows[0], 'love', by);
    return 'match';
  }
  if (placesUsed(await listNames(), by) >= places) return 'full';
  await insertRow('baby_name', await currentHouseholdId(), {
    name: tidyName(name),
    reason: reason.trim() || null,
    suggested_by: by,
    answer: null,
    answer_by: null,
    answered_at: null,
  });
  track('feature_used', { feature: 'names', action: 'suggested' });
  return 'sent';
}

export async function answerName(row: Pick<BabyName, 'name'>, answer: Answer | null, by: string) {
  const at = answer ? new Date().toISOString() : null;
  for (const r of await sameName(row.name)) await updateRow('baby_name', r.id, { answer, answer_by: answer ? by : null, answered_at: at });
  if (answer) track('feature_used', { feature: 'names', action: 'answered' });
}

/** A different name is a new question, so the old answer goes. A new reason alone keeps it. */
export async function editName(row: BabyName, name: string, reason: string): Promise<'saved' | 'already'> {
  const changed = nameKey(name) !== nameKey(row.name);
  if (changed && (await sameName(name)).length) return 'already';
  await updateRow('baby_name', row.id, {
    name: tidyName(name),
    reason: reason.trim() || null,
    ...(changed ? { answer: null, answer_by: null, answered_at: null } : null),
  });
  return 'saved';
}

export const removeName = async (row: Pick<BabyName, 'name'>) => softDeleteRows('baby_name', (await sameName(row.name)).map((r) => r.id));

export const useNames = () => useQuery(['baby_name'], listNames);
