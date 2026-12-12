import { checklistPacks, type ChecklistKind } from '@/content/checklists';
import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { ensureRows, insertRow, softDeleteRow, softDeleteRows, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { stableId } from '@/lib/ids';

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
};

const ITEM_COLS = 'id, checklist_id, text, done, done_at, due_date, quantity, price';
const LISTS = `SELECT id, title, kind, template_ref,
    (SELECT COUNT(*) FROM checklist_item i WHERE i.checklist_id = checklist.id AND i.deleted_at IS NULL) AS total,
    (SELECT COUNT(*) FROM checklist_item i WHERE i.checklist_id = checklist.id AND i.deleted_at IS NULL AND i.done = 1) AS done
  FROM checklist WHERE deleted_at IS NULL`;

/** Copies a ready-made list into the family's own lists, where every item can be changed. */
export async function addPack(kind: Exclude<ChecklistKind, 'custom'>): Promise<string> {
  const index = checklistPacks.findIndex((p) => p.kind === kind);
  const pack = checklistPacks[index];
  const householdId = await currentHouseholdId();
  const id = await stableId(`${householdId}:checklist:${kind}`);
  const items = await Promise.all(
    pack.items.map(async (item, sort) => {
      const [text, quantity] = typeof item === 'string' ? [item, null] : item;
      return {
        id: await stableId(`${id}:${sort}`),
        values: { checklist_id: id, text, quantity, done: 0, done_at: null, due_date: null, price: null, sort },
      };
    })
  );
  await ensureRows('checklist', householdId, [{ id, values: { title: pack.title, kind, template_ref: kind, sort: index } }]);
  await ensureRows('checklist_item', householdId, items);
  return id;
}

export async function createList(title: string): Promise<string> {
  return insertRow('checklist', await currentHouseholdId(), { title: title.trim(), kind: 'custom', template_ref: null, sort: Date.now() });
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
}

export const setDone = (id: string, done: boolean) =>
  updateRow('checklist_item', id, { done: done ? 1 : 0, done_at: done ? new Date().toISOString() : null });

export const updateItem = (id: string, patch: Pick<ChecklistItem, 'text' | 'due_date' | 'quantity' | 'price'>) =>
  updateRow('checklist_item', id, { ...patch, text: patch.text.trim() });

export const deleteItem = (id: string) => softDeleteRow('checklist_item', id);

export function useChecklists() {
  return useQuery(['checklist', 'checklist_item'], ({ db }) => db.getAllAsync<ChecklistSummary>(`${LISTS} ORDER BY sort, created_at`));
}

export function useChecklist(id: string) {
  return useQuery(
    ['checklist', 'checklist_item'],
    async ({ db }) => ({
      list: await db.getFirstAsync<ChecklistSummary>(`${LISTS} AND id = ?`, [id]),
      items: await db.getAllAsync<ChecklistItem>(
        `SELECT ${ITEM_COLS} FROM checklist_item WHERE checklist_id = ? AND deleted_at IS NULL ORDER BY sort, created_at`,
        [id]
      ),
    }),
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
