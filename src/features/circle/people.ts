/** Who someone in the family circle is. Pure, so it can be tested. */

export type Relation =
  | 'nani' | 'nana' | 'dadi' | 'dada' | 'grandma' | 'grandpa'
  | 'mausi' | 'bua' | 'mami' | 'chachi' | 'aunty'
  | 'mama' | 'chacha' | 'uncle'
  | 'friend' | 'other';

export const RELATIONS: { id: Relation; label: string }[] = [
  { id: 'nani', label: 'Nani' },
  { id: 'nana', label: 'Nana' },
  { id: 'dadi', label: 'Dadi' },
  { id: 'dada', label: 'Dada' },
  { id: 'grandma', label: 'Grandma' },
  { id: 'grandpa', label: 'Grandpa' },
  { id: 'mausi', label: 'Mausi' },
  { id: 'bua', label: 'Bua' },
  { id: 'mami', label: 'Mami' },
  { id: 'chachi', label: 'Chachi' },
  { id: 'aunty', label: 'Aunty' },
  { id: 'mama', label: 'Mama' },
  { id: 'chacha', label: 'Chacha' },
  { id: 'uncle', label: 'Uncle' },
  { id: 'friend', label: 'Friend' },
  { id: 'other', label: 'Family' },
];

/** What a relative's phone says about them. Kept short, and checked, since it comes from another phone. */
export type Profile = { relation: Relation | null; name: string | null };

export function readProfile(raw: unknown): Profile {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const relation = RELATIONS.some((r) => r.id === o.relation) ? (o.relation as Relation) : null;
  const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 40) : null;
  return { relation, name };
}

/** "Nani (Sushila)", "Nani", "Sushila", or a gentle fallback. */
export function personLabel(p: Profile | null | undefined): string {
  const rel = p?.relation && p.relation !== 'other' ? RELATIONS.find((r) => r.id === p.relation)!.label : null;
  if (rel && p?.name) return `${rel} (${p.name})`;
  return rel ?? p?.name ?? 'Someone from your family';
}

/** Max people in a circle, as the server allows. */
export const CIRCLE_MAX = 6;
