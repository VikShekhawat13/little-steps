import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, softDeleteRows, updateRow } from '@/db/write';
import { uuidv7 } from '@/lib/ids';

export type Household = { id: string; nickname: string; region: string };
export type Pregnancy = { id: string; lmp_date: string | null; due_date: string; status: 'active' | 'delivered' };

export type Child = { id: string; nickname: string; birth_date: string; pregnancy_id: string | null };

export async function getHousehold(): Promise<Household | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<Household>(
    'SELECT id, nickname, region FROM household WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1'
  );
}

export async function getActivePregnancy(): Promise<Pregnancy | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<Pregnancy>(
    "SELECT id, lmp_date, due_date, status FROM pregnancy WHERE deleted_at IS NULL ORDER BY status = 'active' DESC, created_at DESC LIMIT 1"
  );
}

export async function createHousehold(input: { nickname: string; dueDate: string; lmpDate: string | null }) {
  // A household row belongs to itself.
  const householdId = uuidv7();
  await insertRow('household', householdId, { nickname: input.nickname.trim(), region: 'IN' }, householdId);
  await insertRow('pregnancy', householdId, {
    lmp_date: input.lmpDate,
    due_date: input.dueDate,
    status: 'active',
  });
  return householdId;
}

export async function updateHouseholdNickname(id: string, nickname: string) {
  await updateRow('household', id, { nickname: nickname.trim() });
}

export async function updatePregnancyDates(id: string, dueDate: string, lmpDate: string | null) {
  await updateRow('pregnancy', id, { due_date: dueDate, lmp_date: lmpDate });
}

/** The family every new row belongs to. */
export async function currentHouseholdId(): Promise<string> {
  const household = await getHousehold();
  if (!household) throw new Error('Set up your family first.');
  return household.id;
}

export async function listChildren(): Promise<Child[]> {
  const { db } = getDatabase();
  return db.getAllAsync<Child>(
    'SELECT id, nickname, birth_date, pregnancy_id FROM child WHERE deleted_at IS NULL ORDER BY birth_date DESC, created_at'
  );
}

/** Baby is here: adds the child and closes the pregnancy. Call again for twins. */
export async function addChild(input: { nickname: string; birthDate: string }): Promise<string> {
  const householdId = await currentHouseholdId();
  const pregnancy = await getActivePregnancy();
  const id = await insertRow('child', householdId, {
    nickname: input.nickname.trim(),
    birth_date: input.birthDate,
    pregnancy_id: pregnancy?.id ?? null,
  });
  if (pregnancy?.status === 'active') {
    await updateRow('pregnancy', pregnancy.id, { status: 'delivered', delivered_at: input.birthDate });
  }
  return id;
}

export async function updateChild(id: string, input: { nickname: string; birthDate: string }) {
  await updateRow('child', id, { nickname: input.nickname.trim(), birth_date: input.birthDate });
}

/** Removes a baby added by mistake, with everything logged for them. With no baby left, the pregnancy opens again. */
export async function removeChild(id: string) {
  const { db } = getDatabase();
  for (const table of ['baby_log', 'schedule_item'] as const) {
    const column = table === 'baby_log' ? 'child_id' : 'subject_id';
    const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${table} WHERE ${column} = ? AND deleted_at IS NULL`, [id]);
    await softDeleteRows(table, rows.map((r) => r.id));
  }
  await softDeleteRow('child', id);
  const pregnancy = await getActivePregnancy();
  if (pregnancy && (await listChildren()).length === 0) {
    await updateRow('pregnancy', pregnancy.id, { status: 'active', delivered_at: null });
  }
}

export function useHousehold() {
  return useQuery(['household', 'pregnancy', 'child'], async () => {
    const [household, pregnancy, children] = await Promise.all([getHousehold(), getActivePregnancy(), listChildren()]);
    return { household, pregnancy, children };
  });
}
