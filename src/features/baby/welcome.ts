import { schedulePacks } from '@/content/schedules';
import { addPack } from '@/features/checklists/repo';
import { addSchedulePack } from '@/features/schedules/repo';

export type VaccineChoice = 'child-uip' | 'child-iap' | null;

export const VACCINE_CHOICES = [
  { value: 'child-uip', label: 'National (UIP)' },
  { value: 'child-iap', label: 'Recommended (IAP)' },
] as const;

/** Gets a new family's lists ready: baby's vaccine dates (if they picked a list) and "Home after birth". */
export async function welcomeBaby(childId: string, vaccines: VaccineChoice, firstBaby: boolean) {
  const pack = schedulePacks.find((p) => p.id === vaccines);
  if (pack) await addSchedulePack(pack, childId);
  if (firstBaby) await addPack('recovery');
}
