/** Kinds of visit, with their labels. Pure, so screens and the family circle can share them. */
export type AppointmentKind = 'checkup' | 'scan' | 'vaccine' | 'class' | 'baby' | 'other';
export const APPOINTMENT_KINDS: readonly { value: AppointmentKind; label: string; emoji: string }[] = [
  { value: 'checkup', label: 'Check-up', emoji: '🩺' },
  { value: 'scan', label: 'Scan or test', emoji: '🖥️' },
  { value: 'vaccine', label: 'Vaccine', emoji: '💉' },
  { value: 'baby', label: 'Baby’s doctor', emoji: '👶' },
  { value: 'class', label: 'Class', emoji: '🧘' },
  { value: 'other', label: 'Other', emoji: '📌' },
];
export const kindOf = (k: string) => APPOINTMENT_KINDS.find((x) => x.value === k) ?? APPOINTMENT_KINDS[5];
