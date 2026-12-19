import { checklistPacks, type ChecklistKind, type ChecklistPack } from '@/content/checklists';
import type { BuyingGuide } from '@/content/essentials';
import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { ensureRows, insertRow, softDeleteRow, softDeleteRows, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { stableId } from '@/lib/ids';
import { track } from '@/features/analytics/usage';
import type { Draft, PackKind } from './draft';
import { packItemInfo } from './info';

export type Checklist = { id: string; title: string; kind: ChecklistKind; template_ref: string | null };
export type ChecklistSummary = Checklist & { total: number; done: number };
export type ChecklistItem = {
  id: string;
  checklist_id: string;
  text: string;
  done: number;
  done_at: string | null;
  due_date: string | null;
  quantity: number | null;
  /** Price of one, as typed. No currency conversion. */
  price: number | null;
  /** Position in the ready-made list it came from, or a timestamp for items the family added. */
  sort: number;
};

const ITEM_COLS = 'id, checklist_id, text, done, done_at, due_date, quantity, price, sort';
const LISTS = `SELECT id, title, kind, template_ref,
    (SELECT COUNT(*) FROM checklist_item i WHERE i.checklist_id = checklist.id AND i.deleted_at IS NULL) AS total,
    (SELECT COUNT(*) FROM checklist_item i WHERE i.checklist_id = checklist.id AND i.deleted_at IS NULL AND i.done = 1) AS done
  FROM checklist WHERE deleted_at IS NULL`;

const packItems = (pack: ChecklistPack, listId: string) =>
  Promise.all(
    pack.items.map(async (item, sort) => {
      const [text, quantity] = typeof item === 'string' ? [item, null] : item;
      return {
        id: await stableId(`${listId}:${sort}`),
        values: { checklist_id: listId, text, quantity, done: 0, done_at: null, due_date: null, price: null, sort },
      };
    })
  );

/** Copies a ready-made list into the family's own lists, where every item can be changed. */
export async function addPack(kind: Exclude<ChecklistKind, 'custom'>): Promise<string> {
  const index = checklistPacks.findIndex((p) => p.kind === kind);
  const pack = checklistPacks[index];
  const householdId = await currentHouseholdId();
  const id = await stableId(`${householdId}:checklist:${kind}`);
  const items = await packItems(pack, id);
  await ensureRows('checklist', householdId, [{ id, values: { title: pack.title, kind, template_ref: kind, sort: index } }]);
  await ensureRows('checklist_item', householdId, items);
  return id;
}

/** The family's own copy of a ready-made list, if they added it. */
export async function findPackList(kind: PackKind): Promise<string | null> {
  const row = await getDatabase().db.getFirstAsync<{ id: string }>('SELECT id FROM checklist WHERE template_ref = ? AND deleted_at IS NULL LIMIT 1', [kind]);
  return row?.id ?? null;
}

/**
 * Keeps a ready-made list the way the parent left it in the preview. What they took off is stored as deleted,
 * so it is never offered again as a "new idea".
 */
export async function addDraft(kind: PackKind, draft: Draft): Promise<string> {
  const id = await addPack(kind);
  const pack = checklistPacks.find((p) => p.kind === kind)!;
  const items = await packItems(pack, id);
  const kept = new Map(draft.items.flatMap((i) => (i.position == null ? [] : [[i.position, i] as const])));
  await softDeleteRows('checklist_item', items.filter((_, position) => !kept.has(position)).map((i) => i.id));
  for (const [position, i] of kept) {
    if (i.quantity !== items[position].values.quantity) await updateRow('checklist_item', items[position].id, { quantity: i.quantity });
  }
  const householdId = await currentHouseholdId();
  const now = Date.now();
  const own = draft.items.filter((i) => i.position == null);
  for (const [n, i] of own.entries()) {
    await insertRow('checklist_item', householdId, {
      checklist_id: id,
      text: i.text,
      done: 0,
      done_at: null,
      due_date: null,
      quantity: i.quantity,
      price: null,
      sort: now + n,
    });
  }
  return id;
}

/**
 * Items an app update added to a ready-made list after the family copied it. Items they deleted are
 * still in the table (marked as deleted), so those are never offered again.
 */
async function packAdditions(list: Pick<Checklist, 'id' | 'template_ref'>) {
  const pack = checklistPacks.find((p) => p.kind === list.template_ref);
  if (!pack) return [];
  const { db } = getDatabase();
  const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM checklist_item WHERE checklist_id = ?', [list.id]);
  const known = new Set(rows.map((r) => r.id));
  return (await packItems(pack, list.id)).filter((i) => !known.has(i.id));
}

export async function addPackAdditions(list: Pick<Checklist, 'id' | 'template_ref'>) {
  await ensureRows('checklist_item', await currentHouseholdId(), await packAdditions(list));
}

/** Buying tips for an item of the baby arrival list. Found by position, so they survive a rename. */
export function buyingGuideFor(item: Pick<ChecklistItem, 'sort'>, kind: ChecklistKind): (BuyingGuide & { name: string }) | null {
  const info = packItemInfo(kind, item.sort);
  return info?.guide ? { ...info.guide, name: info.name } : null;
}

export async function createList(title: string): Promise<string> {
  const id = await insertRow('checklist', await currentHouseholdId(), { title: title.trim(), kind: 'custom', template_ref: null, sort: Date.now() });
  track('feature_used', { feature: 'lists', action: 'created' });
  return id;
}

export const renameList = (id: string, title: string) => updateRow('checklist', id, { title: title.trim() });

export async function deleteList(id: string) {
  const { db } = getDatabase();
  const items = await db.getAllAsync<{ id: string }>('SELECT id FROM checklist_item WHERE checklist_id = ? AND deleted_at IS NULL', [id]);
  await softDeleteRows('checklist_item', items.map((i) => i.id));
  await softDeleteRow('checklist', id);
}

export async function addItem(checklistId: string, text: string) {
  await insertRow('checklist_item', await currentHouseholdId(), {
    checklist_id: checklistId,
    text: text.trim(),
    done: 0,
    done_at: null,
    due_date: null,
    quantity: null,
    price: null,
    sort: Date.now(),
  });
  track('feature_used', { feature: 'lists', action: 'item_added' });
}

export const setDone = (id: string, done: boolean) =>
  updateRow('checklist_item', id, { done: done ? 1 : 0, done_at: done ? new Date().toISOString() : null });

export const updateItem = (id: string, patch: Pick<ChecklistItem, 'text' | 'due_date' | 'quantity' | 'price'>) =>
  updateRow('checklist_item', id, { ...patch, text: patch.text.trim() });

export const setQuantity = (id: string, quantity: number | null) => updateRow('checklist_item', id, { quantity });

export const deleteItem = (id: string) => softDeleteRow('checklist_item', id);
/** Undo for deleteItem. */
export const restoreItem = (id: string) => updateRow('checklist_item', id, { deleted_at: null });

export function useChecklists() {
  return useQuery(['checklist', 'checklist_item'], ({ db }) => db.getAllAsync<ChecklistSummary>(`${LISTS} ORDER BY sort, created_at`));
}

export function useChecklist(id: string) {
  return useQuery(
    ['checklist', 'checklist_item'],
    async ({ db }) => {
      const list = await db.getFirstAsync<ChecklistSummary>(`${LISTS} AND id = ?`, [id]);
      const items = await db.getAllAsync<ChecklistItem>(
        `SELECT ${ITEM_COLS} FROM checklist_item WHERE checklist_id = ? AND deleted_at IS NULL ORDER BY sort, created_at`,
        [id]
      );
      return { list, items, additions: list ? (await packAdditions(list)).length : 0 };
    },
    [id]
  );
}

export function useChecklistItem(id: string) {
  return useQuery(
    ['checklist_item'],
    ({ db }) =>
      db.getFirstAsync<ChecklistItem & { kind: ChecklistKind }>(
        `SELECT ${ITEM_COLS}, (SELECT kind FROM checklist c WHERE c.id = checklist_id) AS kind
         FROM checklist_item WHERE id = ? AND deleted_at IS NULL`,
        [id]
      ),
    [id]
  );
}

/** Unfinished items with a date up to `until`. */
export async function listItemsDueBy(until: string): Promise<ChecklistItem[]> {
  const { db } = getDatabase();
  return db.getAllAsync<ChecklistItem>(
    `SELECT ${ITEM_COLS} FROM checklist_item WHERE deleted_at IS NULL AND done = 0 AND due_date IS NOT NULL AND due_date <= ? ORDER BY due_date, sort`,
    [until]
  );
}

/** What the shopping list adds up to: everything planned, and what is already bought. */
export function shoppingTotals(items: Pick<ChecklistItem, 'done' | 'quantity' | 'price'>[]) {
  let planned = 0;
  let bought = 0;
  let unpriced = 0;
  for (const i of items) {
    if (i.price == null) {
      unpriced += 1;
      continue;
    }
    const cost = i.price * (i.quantity ?? 1);
    planned += cost;
    if (i.done) bought += cost;
  }
  return { planned, bought, unpriced };
}

export const formatMoney = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
