import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, softDeleteRows, updateRow } from '@/db/write';
import { uuidv7 } from '@/lib/ids';

export type Household = { id: string; nickname: string; region: string };
export type Pregnancy = {
  id: string;
  lmp_date: string | null;
  due_date: string;
  status: 'active' | 'delivered' | 'paused';
  /** The parents switched back from baby mode: the babies and their entries are kept, but out of sight. */
  reopened: boolean;
};

export type Child = { id: string; nickname: string; birth_date: string; pregnancy_id: string | null };

export async function getHousehold(): Promise<Household | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<Household>(
    'SELECT id, nickname, region FROM household WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1'
  );
}

export async function getActivePregnancy(): Promise<Pregnancy | null> {
  const { db } = getDatabase();
  const row = await db.getFirstAsync<{ id: string; lmp_date: string | null; due_date: string; status: string }>(
    "SELECT id, lmp_date, due_date, status FROM pregnancy WHERE deleted_at IS NULL ORDER BY status IN ('active', 'reopened') DESC, created_at DESC LIMIT 1"
  );
  if (!row) return null;
  // Words of their own in the database, so a late edit from the other phone can't switch a family back by accident.
  const reopened = row.status === 'reopened' || row.status === 'reopened_paused';
  const status = row.status === 'reopened' ? 'active' : row.status === 'reopened_paused' ? 'paused' : (row.status as Pregnancy['status']);
  return { ...row, status, reopened };
}

/** A family starts with a pregnancy, or with a baby who is already here. */
export async function createHousehold(
  input: { nickname: string } & ({ dueDate: string; lmpDate: string | null } | { baby: { nickname: string; birthDate: string } })
): Promise<{ householdId: string; childId: string | null }> {
  // A household row belongs to itself.
  const householdId = uuidv7();
  await insertRow('household', householdId, { nickname: input.nickname.trim(), region: 'IN' }, householdId);
  if ('baby' in input) return { householdId, childId: await addChild(input.baby) };
  await addPregnancy(input.dueDate, input.lmpDate);
  return { householdId, childId: null };
}

export async function addPregnancy(dueDate: string, lmpDate: string | null = null) {
  await insertRow('pregnancy', await currentHouseholdId(), { lmp_date: lmpDate, due_date: dueDate, status: 'active' });
}

/** Hides the countdown, weeks and week notes without deleting anything, or brings them back. */
export async function setPregnancyPaused(id: string, paused: boolean) {
  const reopened = (await getActivePregnancy())?.reopened;
  await updateRow('pregnancy', id, { status: reopened ? (paused ? 'reopened_paused' : 'reopened') : paused ? 'paused' : 'active' });
}

/** Back from baby mode to the pregnancy view, for both parents. Nothing logged for the baby is deleted. */
export async function switchBackToPregnancy() {
  const pregnancy = await getActivePregnancy();
  if (pregnancy?.status === 'delivered') await updateRow('pregnancy', pregnancy.id, { status: 'reopened', delivered_at: null });
}

/** Baby mode again, with the babies that were kept. */
export async function switchToBabyAgain() {
  const pregnancy = await getActivePregnancy();
  const youngest = (await listAllChildren())[0];
  if (pregnancy?.reopened && youngest) await updateRow('pregnancy', pregnancy.id, { status: 'delivered', delivered_at: youngest.birth_date });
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

/** The babies the app shows: none while the parents switched back to the pregnancy view. */
export async function listChildren(): Promise<Child[]> {
  const [children, pregnancy] = await Promise.all([listAllChildren(), getActivePregnancy()]);
  return pregnancy?.reopened ? [] : children;
}

async function listAllChildren(): Promise<Child[]> {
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
  if (pregnancy && pregnancy.status !== 'delivered') {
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
  for (const table of ['baby_log', 'baby_note', 'growth', 'milestone', 'schedule_item'] as const) {
    const column = table === 'schedule_item' ? 'subject_id' : 'child_id';
    const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${table} WHERE ${column} = ? AND deleted_at IS NULL`, [id]);
    await softDeleteRows(table, rows.map((r) => r.id));
  }
  await softDeleteRow('child', id);
  const pregnancy = await getActivePregnancy();
  if (pregnancy && (await listAllChildren()).length === 0) {
    await updateRow('pregnancy', pregnancy.id, { status: 'active', delivered_at: null });
  }
}

/** What the app is for right now. Decides the home screen and the second tab. */
export type Stage = 'pregnant' | 'parent' | 'paused' | 'none';
export function stageOf(data: { pregnancy: Pregnancy | null; children: Child[] } | undefined): Stage | null {
  if (!data) return null;
  if (data.children.length) return 'parent';
  if (!data.pregnancy) return 'none';
  return data.pregnancy.status === 'paused' ? 'paused' : 'pregnant';
}

export function useHousehold() {
  return useQuery(['household', 'pregnancy', 'child'], async () => {
    const [household, pregnancy, all] = await Promise.all([getHousehold(), getActivePregnancy(), listAllChildren()]);
    const hidden = pregnancy?.reopened ?? false;
    return { household, pregnancy, children: hidden ? [] : all, kept: hidden ? all : [] };
  });
}
