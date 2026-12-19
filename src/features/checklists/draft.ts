import { create } from 'zustand';

import { checklistPacks, type ChecklistPack } from '@/content/checklists';

/**
 * A ready-made list being looked through before it is added to "My lists". Nothing is saved until then;
 * the changes are only kept while the app is open, so leaving the screen by accident loses nothing.
 */
export type PackKind = ChecklistPack['kind'];
export type DraftItem = {
  /** Position in the ready-made list, or null for an item the parent added. */
  position: number | null;
  key: string;
  text: string;
  quantity: number | null;
};
export type Draft = { items: DraftItem[]; nextOwn: number };

export function freshDraft(kind: PackKind): Draft {
  const pack = checklistPacks.find((p) => p.kind === kind);
  return {
    nextOwn: 1,
    items: (pack?.items ?? []).map((x, position) => ({
      position,
      key: `p${position}`,
      text: typeof x === 'string' ? x : x[0],
      quantity: typeof x === 'string' ? null : x[1],
    })),
  };
}

export const withItem = (d: Draft, text: string): Draft =>
  text.trim()
    ? { nextOwn: d.nextOwn + 1, items: [...d.items, { position: null, key: `o${d.nextOwn}`, text: text.trim(), quantity: null }] }
    : d;
export const withoutItem = (d: Draft, key: string): Draft => ({ ...d, items: d.items.filter((i) => i.key !== key) });
export const withQuantity = (d: Draft, key: string, quantity: number | null): Draft => ({
  ...d,
  items: d.items.map((i) => (i.key === key ? { ...i, quantity } : i)),
});

type Drafts = { drafts: Partial<Record<PackKind, Draft>>; put: (kind: PackKind, d: Draft | null) => void };
export const useDrafts = create<Drafts>((set) => ({
  drafts: {},
  put: (kind, d) => set((s) => ({ drafts: { ...s.drafts, [kind]: d ?? undefined } })),
}));
