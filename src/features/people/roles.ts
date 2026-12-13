/** Who uses this phone. A role changes what comes first, never what someone may do. */
export type Role = 'mom' | 'dad' | 'parent';

export const ROLES: readonly { value: Role; emoji: string; expecting: string; born: string; about: string }[] = [
  { value: 'mom', emoji: '🤰', expecting: 'Mom-to-be', born: 'Mom', about: 'Kicks, contractions and visits come first' },
  { value: 'dad', emoji: '🧔', expecting: 'Dad-to-be', born: 'Dad', about: 'Getting ready for the day comes first' },
  { value: 'parent', emoji: '💛', expecting: 'Parent-to-be', born: 'Parent', about: 'A bit of everything' },
];

/** After the birth "mom-to-be" becomes "mom" by itself. An unknown role from a newer app reads as parent. */
export function roleLabel(role: string | null | undefined, expecting: boolean): string {
  const r = ROLES.find((x) => x.value === role) ?? ROLES[2];
  return expecting ? r.expecting : r.born;
}

/** The usual other half, as a first guess when the phone is handed over. Parents can change it. */
export const otherRole = (role: Role | null): Role => (role === 'mom' ? 'dad' : role === 'dad' ? 'mom' : 'parent');
