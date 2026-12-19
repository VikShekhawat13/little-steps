import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { adoptShared } from '@/features/me/adopt';
import { useSettings } from '@/features/settings/store';
import { uuidv7 } from '@/lib/ids';
import type { Role } from './roles';

export type Person = { id: string; role: Role };

export async function listPeople(): Promise<Person[]> {
  const { db } = getDatabase();
  return db.getAllAsync<Person>('SELECT id, role FROM person WHERE deleted_at IS NULL ORDER BY created_at');
}

/** The id that marks what this parent wrote. Works before a role is chosen. */
export async function myId(): Promise<string> {
  const s = useSettings.getState();
  if (s.personId) return s.personId;
  const id = uuidv7();
  await s.set('personId', id);
  return id;
}

async function remember(id: string, role: Role) {
  const s = useSettings.getState();
  await s.set('personId', id);
  await s.set('role', role);
  await s.set('roleAsked', true);
}

/**
 * Chooses the role for this phone. Returns the person who already has it when that could be the same
 * parent on an earlier phone; the screen then asks, and calls `continueAs` or this again with `isNew`.
 */
export async function chooseRole(role: Role, isNew = false): Promise<Person | null> {
  const people = await listPeople();
  const id = await myId();
  const known = people.some((p) => p.id === id);
  if (!known && !isNew) {
    const same = people.find((p) => p.role === role);
    if (same) return same;
  }
  if (known) await updateRow('person', id, { role });
  else await insertRow('person', await currentHouseholdId(), { role }, id);
  await remember(id, role);
  return null;
}

/** A parent on a new phone, or one who first answered on the partner's phone: their names and letters stay theirs. */
export async function continueAs(person: Person): Promise<void> {
  const { db } = getDatabase();
  const old = useSettings.getState().personId;
  if (old && old !== person.id) {
    for (const [table, column] of [['baby_name', 'suggested_by'], ['baby_name', 'answer_by'], ['letter', 'author'], ['my_letter', 'author'], ['parent_entry', 'person_id']] as const) {
      const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${table} WHERE ${column} = ? AND deleted_at IS NULL`, [old]);
      for (const r of rows) await updateRow(table, r.id, { [column]: person.id });
    }
  }
  await remember(person.id, person.role);
  await adoptShared(person.id);
}

/** The other parent, when they answer on this phone and have not used the app themselves. */
export const addPartner = async (role: Role): Promise<string> => insertRow('person', await currentHouseholdId(), { role });

/** After joining another family, this phone asks again who is using it. */
export async function forgetRole(): Promise<void> {
  const s = useSettings.getState();
  await s.set('personId', null);
  await s.set('role', null);
  await s.set('roleAsked', false);
  await s.set('namesSeen', []);
  // A new family starts with nothing shared.
  await s.set('meShare', []);
}

export function usePeople() {
  const personId = useSettings((s) => s.personId);
  const role = useSettings((s) => s.role);
  const { data } = useQuery(['person'], listPeople);
  return { ready: data !== undefined, me: personId, role, people: data ?? [], partner: data?.find((p) => p.id !== personId) ?? null };
}
