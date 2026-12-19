import { checklistPacks, type ChecklistKind } from '@/content/checklists';
import { buyingGuides, type BuyingGuide } from '@/content/essentials';
import { isCounted, listNotes } from '@/content/listNotes';

/**
 * What the app knows about an item of a ready-made list: more to read, and whether it has a number.
 * Found by position, so it survives a rename. Items the family added have neither.
 */
export function packItemInfo(
  kind: ChecklistKind,
  sort: number
): { name: string; note: string | null; guide: BuyingGuide | null; counted: boolean } | null {
  const entry = checklistPacks.find((p) => p.kind === kind)?.items[sort];
  if (!entry) return null;
  const name = typeof entry === 'string' ? entry : entry[0];
  const guide = kind === 'baby_essentials' ? (buyingGuides[name] ?? null) : null;
  return { name, guide, note: guide?.tip ?? listNotes[name] ?? null, counted: typeof entry !== 'string' || isCounted(name) };
}
