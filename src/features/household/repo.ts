import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, updateRow } from '@/db/write';
import { uuidv7 } from '@/lib/ids';

export type Household = { id: string; nickname: string; region: string };
export type Pregnancy = { id: string; lmp_date: string | null; due_date: string; status: 'active' | 'delivered' };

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

export function useHousehold() {
  return useQuery(['household', 'pregnancy'], async () => {
    const [household, pregnancy] = await Promise.all([getHousehold(), getActivePregnancy()]);
    return { household, pregnancy };
  });
}
