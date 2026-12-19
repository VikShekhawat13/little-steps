/**
 * What the family circle sees: built from this phone's own data and the parents' choices.
 * Only what is listed here can ever leave for relatives. Notes, places, questions, kicks, contractions,
 * baby's day, names in progress and the mood journal are never read here at all.
 * Pure, so it can be tested.
 */
import { circleItemId, contentHash } from '@/crypto/circle';
import { visitIsOver } from '@/features/appointments/timing';
import { dayOf, today } from '@/lib/dates';

/** What the parents switched on. The week, or baby's age, is always shared. */
export type CircleShare = {
  visits: boolean;
  bag: boolean;
  firsts: boolean;
  growth: boolean;
  vaccines: boolean;
  letters: boolean;
};

export const NOTHING_EXTRA: CircleShare = {
  visits: false,
  bag: false,
  firsts: false,
  growth: false,
  vaccines: false,
  letters: false,
};

export function readShare(json: string | null | undefined): CircleShare {
  try {
    const raw = JSON.parse(json ?? '{}') as Record<string, unknown>;
    const out = { ...NOTHING_EXTRA };
    for (const k of Object.keys(out) as (keyof CircleShare)[]) out[k] = raw[k] === true;
    return out;
  } catch {
    return { ...NOTHING_EXTRA };
  }
}

/** "Tell them later": relatives still see the pregnancy although baby is here. Kept next to the choices above, and synced with them. */
export function readHeld(json: string | null | undefined): boolean {
  try {
    return (JSON.parse(json ?? '{}') as Record<string, unknown>).arrival_held === true;
  } catch {
    return false;
  }
}

export type CircleKind = 'summary' | 'next_visit' | 'bag' | 'next_vaccine' | 'first' | 'growth' | 'letter';
/** Kinds a family has one of. The others have one item for each first, measurement or letter. */
export const SINGLE_KINDS: CircleKind[] = ['summary', 'next_visit', 'bag', 'next_vaccine'];

export type CircleSource = {
  nickname: string | null;
  pregnancy: { due_date: string } | null;
  child: { nickname: string; birth_date: string } | null;
  appointments: { starts_at: string; kind: string }[];
  bag: { done: number; total: number } | null;
  vaccines: { name: string; due_date: string | null; status: string }[];
  firsts: { id: string; title: string; happened_on: string }[];
  growth: { id: string; measured_on: string; weight_g: number | null; length_mm: number | null }[];
  letters: { id: string; at: string; body: string }[];
};

/** One shared item. `id` is the source row's id, or null for kinds a family has only one of. */
export type CircleItem = { kind: CircleKind; id: string | null; data: Record<string, unknown> };

export function buildCircleItems(src: CircleSource, share: CircleShare, now = Date.now(), held = false): CircleItem[] {
  const items: CircleItem[] = [];
  // While the news is held back, nothing may hint at it: not the summary, firsts, growth, vaccines, baby's doctor or newer letters.
  const quiet = held && src.child != null;
  const baby = src.child != null && !quiet;
  const day = today();

  items.push({
    kind: 'summary',
    id: null,
    data: baby
      ? { stage: 'baby', family: src.nickname, baby: src.child!.nickname, born_on: src.child!.birth_date }
      : { stage: 'expecting', family: src.nickname, due_date: src.pregnancy?.due_date ?? null },
  });

  if (share.visits) {
    const next = src.appointments
      .filter((a) => !visitIsOver(a.starts_at, now) && !(quiet && (a.kind === 'baby' || a.kind === 'vaccine')))
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
    if (next) items.push({ kind: 'next_visit', id: null, data: { day: dayOf(next.starts_at), kind: next.kind } });
  }

  if (share.bag && !baby && src.bag && src.bag.total > 0) {
    items.push({ kind: 'bag', id: null, data: { done: src.bag.done, total: src.bag.total } });
  }

  if (share.vaccines && baby) {
    const next = src.vaccines
      .filter((v) => v.status === 'planned' && v.due_date != null && v.due_date >= day)
      .sort((a, b) => a.due_date!.localeCompare(b.due_date!))[0];
    if (next) items.push({ kind: 'next_vaccine', id: null, data: { name: next.name, due_date: next.due_date } });
  }

  if (share.firsts && baby) {
    for (const f of src.firsts) items.push({ kind: 'first', id: f.id, data: { title: f.title, happened_on: f.happened_on } });
  }

  if (share.growth && baby) {
    for (const g of src.growth)
      items.push({ kind: 'growth', id: g.id, data: { measured_on: g.measured_on, weight_g: g.weight_g, length_mm: g.length_mm } });
  }

  if (share.letters) {
    for (const l of src.letters) if (!quiet || dayOf(l.at) < src.child!.birth_date) items.push({ kind: 'letter', id: l.id, data: { at: l.at, body: l.body } });
  }

  return items;
}

export type Planned = { id: string; kind: string; hash: string; deleted: boolean; data: unknown };

/**
 * What has to go up: new or changed items, and deletions for items no longer shared. Pure, so it can be tested.
 * `sent` is what this phone shared last, by id. A different key makes every hash different, so all goes up again.
 */
export function planCirclePush(
  householdId: string,
  items: CircleItem[],
  sent: Map<string, { kind: string; hash: string }>,
  fingerprint: string
): Planned[] {
  const out: Planned[] = [];
  const keep = new Set<string>();
  for (const item of items) {
    const id = item.id ?? circleItemId(householdId, item.kind);
    keep.add(id);
    const hash = contentHash(`${fingerprint}|${item.kind}|${JSON.stringify(item.data)}`);
    if (sent.get(id)?.hash !== hash) out.push({ id, kind: item.kind, hash, deleted: false, data: item.data });
  }
  for (const [id, s] of sent) {
    if (keep.has(id)) continue;
    const hash = contentHash(`${fingerprint}|${s.kind}|deleted`);
    if (s.hash !== hash) out.push({ id, kind: s.kind, hash, deleted: true, data: {} });
  }
  return out;
}
