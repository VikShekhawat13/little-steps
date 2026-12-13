import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';

/** Only a name and a number. No blood group or other health details. */
export const CONTACT_KINDS = [
  { value: 'hospital', label: 'Hospital', emoji: '🏥' },
  { value: 'doctor', label: 'Doctor', emoji: '🩺' },
  { value: 'ride', label: 'Ride', emoji: '🚗' },
  { value: 'person', label: 'Family or friend', emoji: '💛' },
] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number]['value'];
export type Contact = { id: string; kind: ContactKind; label: string; phone: string };
export type ContactInput = Omit<Contact, 'id'>;

/** What the dialler gets: digits, with a plus in front if there was one. Null when it can't be a number. */
export function dialable(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 3 || digits.length > 15 || /[^\d\s()+.-]/.test(phone.trim())) return null;
  return (phone.trim().startsWith('+') ? '+' : '') + digits;
}

const tidy = (x: ContactInput) => ({ kind: x.kind, label: x.label.trim(), phone: x.phone.trim() });
export const addContact = async (x: ContactInput) => insertRow('birth_contact', await currentHouseholdId(), tidy(x));
export const updateContact = (id: string, x: ContactInput) => updateRow('birth_contact', id, tidy(x));
export const deleteContact = (id: string) => softDeleteRow('birth_contact', id);

export function useContacts() {
  return useQuery(['birth_contact'], async ({ db }) => {
    const rows = await db.getAllAsync<Contact>('SELECT id, kind, label, phone FROM birth_contact WHERE deleted_at IS NULL ORDER BY created_at');
    const order = (k: string) => CONTACT_KINDS.findIndex((x) => x.value === k);
    return rows.sort((a, b) => order(a.kind) - order(b.kind));
  });
}
