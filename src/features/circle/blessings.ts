/**
 * Love and blessings: a relative in the family circle sends a ❤️ or a few kind words; both parents see them.
 *
 * - Sealed with the circle key, like everything in the circle. The server only knows a blessing was sent, and by whom.
 * - A relative sees only the blessings they sent themself, not other relatives'.
 * - On a parent's phone, blessings are kept in circle_item (household = this family), read since a cursor.
 *   A parent can hide one: it is deleted for both parents.
 */
import { getRandomBytes } from 'expo-crypto';

import { sealCircleItem, openCircleItem } from '@/crypto/circle';
import { getDatabase } from '@/db/client';
import { dbEvents } from '@/db/events';
import { useSettings } from '@/features/settings/store';
import { uuidv7 } from '@/lib/ids';
import { friendlyError, supabase } from '@/sync/supabase';
import { sendAlertsSoon } from '@/features/notify/alerts';
import { personLabel, readProfile, type Profile } from './people';

export const BLESSING_MAX = 280;

export type Blessing = { id: string; type: 'heart' | 'note'; body: string | null; at: string; from: Profile; mine: boolean };

/** Checks what came out of a sealed blessing. Anything odd is dropped rather than shown. */
export function readBlessing(id: string, data: unknown, mine = false): Blessing | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  const type = d.type === 'heart' || d.type === 'note' ? d.type : null;
  const at = typeof d.at === 'string' && !Number.isNaN(Date.parse(d.at)) ? d.at : null;
  if (!type || !at) return null;
  const body = typeof d.body === 'string' ? d.body.trim().slice(0, BLESSING_MAX) : null;
  if (type === 'note' && !body) return null;
  return { id, type, body: type === 'note' ? body : null, at, from: readProfile(d.from), mine };
}

/** "Nani (Sushila) sent love" / "Nani (Sushila)". */
export function blessingTitle(b: Blessing): string {
  const who = personLabel(b.from);
  return b.type === 'heart' ? `${who} sent love ❤️` : who;
}

export function sortNewest(list: Blessing[]): Blessing[] {
  return [...list].sort((a, b) => b.at.localeCompare(a.at));
}

/** Blessings not seen yet, newest first. */
export function unseen(list: Blessing[], seenAt: string | null): Blessing[] {
  return sortNewest(list).filter((b) => !b.mine && (!seenAt || b.at > seenAt));
}

async function myUserId(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.user.id ?? null;
}

async function store(householdId: string, id: string, data: unknown, author: string | null) {
  const { db } = getDatabase();
  await db.runAsync(
    `INSERT INTO circle_item (id, household_id, kind, data, author) VALUES (?, ?, 'blessing', ?, ?)
     ON CONFLICT(id) DO UPDATE SET data = excluded.data, author = excluded.author`,
    [id, householdId, JSON.stringify(data), author]
  );
}

export async function listBlessings(householdId: string): Promise<Blessing[]> {
  const { db } = getDatabase();
  const me = await myUserId().catch(() => null);
  const rows = await db.getAllAsync<{ id: string; data: string; author: string | null }>(
    "SELECT id, data, author FROM circle_item WHERE household_id = ? AND kind = 'blessing'",
    [householdId]
  );
  const out: Blessing[] = [];
  for (const r of rows) {
    try {
      const b = readBlessing(r.id, JSON.parse(r.data), r.author != null && r.author === me);
      if (b) out.push(b);
    } catch {
      // Damaged: left out.
    }
  }
  return sortNewest(out);
}

/** On a relative's phone: sends love to a family they follow. */
export async function sendBlessing(
  follow: { householdId: string; key: Uint8Array; version: number },
  from: Profile,
  body: string | null
): Promise<void> {
  const text = body?.trim().slice(0, BLESSING_MAX) || null;
  const data = { type: text ? 'note' : 'heart', body: text, at: new Date().toISOString(), from };
  const id = uuidv7();
  const { deviceId, clock } = getDatabase();
  const record = {
    id,
    household_id: follow.householdId,
    table_name: 'blessing',
    hlc: clock.now(),
    device_id: deviceId,
    deleted: false,
    key_version: follow.version,
    payload: sealCircleItem(follow.key, 'blessing', id, data, getRandomBytes),
  };
  const { error } = await supabase().rpc('push_circle_records', { p_records: [record] });
  if (error) throw new Error(friendlyError(error));
  sendAlertsSoon();
  await store(follow.householdId, id, data, await myUserId());
  dbEvents.emit('circle_item');
}

type PulledRow = { id: string; table_name: string; deleted: boolean; payload: string; author: string | null; server_seq: number };

/**
 * On a parent's phone: brings new blessings down. Run after each sync. Blessings sealed with an older circle key
 * (before someone was removed) can't be opened by a phone that never had it, and are skipped.
 */
export async function pullBlessings(householdId: string, key: Uint8Array): Promise<number> {
  const { db } = getDatabase();
  const saved = useSettings.getState().blessingCursor;
  let after = saved?.householdId === householdId ? saved.seq : 0;
  let added = 0;
  for (;;) {
    const { data, error } = await supabase().rpc('pull_circle', { p_household: householdId, p_after: after, p_limit: 500 });
    if (error) throw new Error(friendlyError(error));
    const page = (data ?? []) as PulledRow[];
    for (const r of page) {
      after = Math.max(after, r.server_seq);
      if (r.table_name !== 'blessing') continue;
      if (r.deleted) {
        await db.runAsync('DELETE FROM circle_item WHERE id = ?', [r.id]);
        continue;
      }
      try {
        const opened = openCircleItem(key, 'blessing', r.id, r.payload);
        if (!readBlessing(r.id, opened)) continue;
        await store(householdId, r.id, opened, r.author);
        added += 1;
      } catch {
        // Sealed with a key this phone never had.
      }
    }
    if (page.length < 500) break;
  }
  if (saved?.householdId !== householdId || saved.seq !== after) {
    await useSettings.getState().set('blessingCursor', { householdId, seq: after });
  }
  if (added) dbEvents.emit('circle_item');
  return added;
}

/** On a parent's phone: hides a blessing for both parents. The relative keeps their own copy. */
export async function hideBlessing(householdId: string, key: Uint8Array, version: number, id: string): Promise<void> {
  const { db, deviceId, clock } = getDatabase();
  const record = {
    id,
    household_id: householdId,
    table_name: 'blessing',
    hlc: clock.now(),
    device_id: deviceId,
    deleted: true,
    key_version: version,
    payload: sealCircleItem(key, 'blessing', id, {}, getRandomBytes),
  };
  const { error } = await supabase().rpc('push_circle_records', { p_records: [record] });
  if (error) throw new Error(friendlyError(error));
  await db.runAsync('DELETE FROM circle_item WHERE id = ?', [id]);
  dbEvents.emit('circle_item');
}
