/** How two parents agree on a name. Pure rules, no storage. */
export type Answer = 'love' | 'maybe' | 'no';

export type BabyName = {
  id: string;
  name: string;
  reason: string | null;
  suggested_by: string;
  answer: Answer | null;
  answer_by: string | null;
  answered_at: string | null;
  created_at: string;
};

/** A "maybe" comes back for a second look after a week. */
export const MAYBE_DAYS = 7;
export const NAME_MAX = 40;

export const tidyName = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ');
export const nameKey = (name: string) => tidyName(name).toLocaleLowerCase();

/** How many names this parent has on the list. A "Not for me" gives the place back. */
export const placesUsed = (rows: BabyName[], by: string) => rows.filter((r) => r.suggested_by === by && r.answer !== 'no').length;

export type NameLists = {
  /** Cards for this parent to answer, oldest first. */
  deck: BabyName[];
  /** Names both love, newest first. */
  agreed: BabyName[];
  maybe: BabyName[];
  /** My own suggestions the other parent has not seen to yet. */
  waiting: BabyName[];
  passed: BabyName[];
};

/**
 * Sorts all names for one parent. Two phones without internet can each add the same name. That makes two
 * rows for one name, and both parents clearly like it, so it counts as agreed until someone answers differently.
 */
export function nameLists(rows: readonly BabyName[], me: string, now: number): NameLists {
  const groups = new Map<string, BabyName[]>();
  for (const r of rows) groups.set(nameKey(r.name), [...(groups.get(nameKey(r.name)) ?? []), r]);

  const out: NameLists = { deck: [], agreed: [], maybe: [], waiting: [], passed: [] };
  for (const group of groups.values()) {
    const answered = group.filter((r) => r.answer).sort((a, b) => (b.answered_at ?? '').localeCompare(a.answered_at ?? ''))[0];
    const row = answered ?? group[0];
    const both = new Set(group.map((r) => r.suggested_by)).size > 1;
    const answer = answered?.answer ?? (both ? 'love' : null);
    if (answer === 'love') out.agreed.push(row);
    else if (answer === 'no') out.passed.push(row);
    else if (answer === 'maybe') {
      const again = row.suggested_by !== me && now - Date.parse(row.answered_at ?? '') >= MAYBE_DAYS * 86_400_000;
      (again ? out.deck : out.maybe).push(row);
    } else (row.suggested_by === me ? out.waiting : out.deck).push(row);
  }
  const when = (r: BabyName) => r.answered_at ?? r.created_at;
  out.deck.sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const list of [out.agreed, out.maybe, out.waiting, out.passed]) list.sort((a, b) => when(b).localeCompare(when(a)));
  return out;
}

/** How far a card must be dragged, in points, to count as an answer. */
export const SWIPE = 90;

/** Right is a yes, up is a maybe, left is a kind no. Everything else falls back. */
export function answerForDrag(dx: number, dy: number): Answer | null {
  if (dy < -SWIPE && -dy > Math.abs(dx)) return 'maybe';
  if (dx > SWIPE) return 'love';
  if (dx < -SWIPE) return 'no';
  return null;
}
