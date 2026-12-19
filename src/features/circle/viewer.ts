/**
 * Family circle on a relative's phone (Nani, an aunt…): joining a family, and keeping what it shares up to date.
 *
 * - The phone has its own key pair. The secret half stays in the phone's secure storage; the public half goes to
 *   the server so a parent can seal the circle key for this phone.
 * - Joining in person: the QR carries the circle key. Joining from afar: the link only lets the phone ask; once a
 *   parent lets it in, the phone opens the circle key a parent sealed for it.
 * - What the family shares is kept in circle_item, read-only. The phone writes only one thing back: who this
 *   person is, so both parents see "Nani (Sushila)".
 */
import { getRandomBytes } from 'expo-crypto';
import { base64 } from '@scure/base';

import { KEY_BYTES } from '@/crypto/box';
import { checkNumber, makeViewerKeys, openCircleItem, openCircleKey, publicKeyOf, sealCircleItem, sealRequestDetails } from '@/crypto/circle';
import { decodeCircleInvite, tokenFromCircleLink } from '@/crypto/codes';
import { getDatabase } from '@/db/client';
import { dbEvents } from '@/db/events';
import { uuidv7 } from '@/lib/ids';
import { secureStore } from '@/lib/secureStore';
import { useSettings } from '@/features/settings/store';
import { friendlyError, supabase } from '@/sync/supabase';
import { sendAlertsSoon } from '@/features/notify/alerts';
import { readProfile, type Profile } from './people';

const SECRET_NAME = 'littlesteps.viewerkey.v1';

async function viewerKeys(): Promise<{ secretKey: Uint8Array; publicKey: string }> {
  const stored = await secureStore.get(SECRET_NAME);
  if (stored) {
    const secretKey = base64.decode(stored);
    return { secretKey, publicKey: publicKeyOf(secretKey) };
  }
  const made = makeViewerKeys(getRandomBytes);
  await secureStore.set(SECRET_NAME, base64.encode(made.secretKey));
  return made;
}

export async function forgetViewerKeys(): Promise<void> {
  await secureStore.remove(SECRET_NAME);
}

/** Who this person is, as they told the app. */
export function myProfile(): Profile {
  const s = useSettings.getState();
  return readProfile({ relation: s.circleRelation, name: s.myName });
}

export type Follow = {
  householdId: string;
  key: Uint8Array;
  version: number;
  joinedAt: string;
  active: boolean;
  removed: boolean;
  blessings: boolean;
  cursor: number;
  profileId: string;
  profileSent: string | null;
  syncedAt: string | null;
};

type FollowRow = {
  household_id: string;
  circle_key: string;
  key_version: number;
  joined_at: string;
  active: number;
  removed: number;
  blessings: number;
  pull_cursor: number;
  profile_id: string;
  profile_sent: string | null;
  synced_at: string | null;
};

const toFollow = (r: FollowRow): Follow => ({
  householdId: r.household_id,
  key: base64.decode(r.circle_key),
  version: r.key_version,
  joinedAt: r.joined_at,
  active: r.active === 1,
  removed: r.removed === 1,
  blessings: r.blessings === 1,
  cursor: r.pull_cursor,
  profileId: r.profile_id,
  profileSent: r.profile_sent,
  syncedAt: r.synced_at,
});

export async function listFollows(): Promise<Follow[]> {
  const { db } = getDatabase();
  const rows = await db.getAllAsync<FollowRow>('SELECT * FROM circle_follow ORDER BY joined_at');
  return rows.map(toFollow);
}

export async function followCount(): Promise<number> {
  const { db } = getDatabase();
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM circle_follow');
  return r?.n ?? 0;
}

async function saveFollow(householdId: string, key: Uint8Array, version: number, joinedAt: string) {
  const { db } = getDatabase();
  await db.runAsync(
    `INSERT INTO circle_follow (household_id, circle_key, key_version, joined_at, profile_id) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(household_id) DO UPDATE SET circle_key = excluded.circle_key, key_version = excluded.key_version, removed = 0`,
    [householdId, base64.encode(key), version, joinedAt, uuidv7()]
  );
  dbEvents.emit('circle_follow');
}

/** In person: the QR from a parent's phone. In at once. */
export async function joinWithCircleQr(scanned: string): Promise<string> {
  const invite = decodeCircleInvite(scanned.trim());
  if (!invite) throw new Error('That isn’t a Little Steps family circle code. Ask them to open Profile → Family circle → Show a QR code.');
  const { publicKey } = await viewerKeys();
  const { data, error } = await supabase().rpc('join_circle', { p_token: invite.token, p_public_key: publicKey });
  if (error) throw new Error(friendlyError(error));
  const householdId = String(data);
  await saveFollow(householdId, invite.key, invite.version, new Date().toISOString());
  await syncCircles();
  return householdId;
}

/** From afar: the shared link. Asks to join; returns the check number both phones show. */
export async function askToJoin(linkText: string): Promise<string> {
  const token = tokenFromCircleLink(linkText);
  if (!token) throw new Error('That isn’t a Little Steps invite link. Ask them to send a new one.');
  const { publicKey } = await viewerKeys();
  const details = sealRequestDetails(token, myProfile(), getRandomBytes);
  const { data, error } = await supabase().rpc('request_circle', { p_token: token, p_public_key: publicKey, p_details: details });
  if (error) throw new Error(friendlyError(error));
  sendAlertsSoon();
  await useSettings.getState().set('circlePending', { requestId: String(data), token });
  return checkNumber(token, publicKey);
}

export async function pendingCheckNumber(): Promise<string | null> {
  const pending = useSettings.getState().circlePending;
  if (!pending) return null;
  return checkNumber(pending.token, (await viewerKeys()).publicKey);
}

/** 'approved' once a parent let this phone in (and the family is saved here), otherwise where it stands. */
export async function checkRequest(): Promise<'waiting' | 'approved' | 'declined' | 'gone' | 'none'> {
  const pending = useSettings.getState().circlePending;
  if (!pending) return 'none';
  const { data, error } = await supabase().rpc('my_circle_request', { p_request: pending.requestId });
  if (error) throw new Error(friendlyError(error));
  const state = String(data) as 'waiting' | 'approved' | 'declined' | 'gone';
  if (state === 'approved') {
    await syncCircles();
    if ((await followCount()) > 0) await useSettings.getState().set('circlePending', null);
    else return 'waiting';
  }
  if (state === 'declined' || state === 'gone') await useSettings.getState().set('circlePending', null);
  return state;
}

type Circle = {
  household_id: string;
  joined_at: string;
  key_version: number;
  sealed_key: string | null;
  active: boolean;
  blessings: boolean;
};

type PulledRow = {
  id: string;
  table_name: string;
  deleted: boolean;
  key_version: number;
  payload: string;
  author: string | null;
  server_seq: number;
};

/** Kinds this phone shows. Anything else (from a newer app version) is skipped. */
const SHOWN = new Set(['summary', 'next_visit', 'bag', 'next_vaccine', 'first', 'growth', 'letter', 'blessing']);

/**
 * Brings every followed family up to date: new keys, paused or not, removed or not, then what changed.
 * A family that removed this person stays on the phone, marked, with what it showed until then.
 */
export async function syncCircles(): Promise<{ unreadable: number }> {
  const { db, deviceId, clock } = getDatabase();
  const { data, error } = await supabase().rpc('my_circles');
  if (error) throw new Error(friendlyError(error));
  const circles = (data ?? []) as Circle[];
  const { secretKey } = await viewerKeys();
  const me = (await supabase().auth.getSession()).data.session?.user.id ?? null;
  let unreadable = 0;

  // New families from an approved request, and new keys after someone else was removed.
  for (const c of circles) {
    const known = (await listFollows()).find((f) => f.householdId === c.household_id);
    if (c.sealed_key) {
      try {
        const key = openCircleKey(c.sealed_key, c.key_version, secretKey);
        if (!known || known.version !== c.key_version || base64.encode(known.key) !== base64.encode(key)) {
          await saveFollow(c.household_id, key, c.key_version, c.joined_at);
        }
      } catch {
        unreadable += 1;
      }
    }
    await db.runAsync('UPDATE circle_follow SET active = ?, blessings = ?, removed = 0 WHERE household_id = ?', [
      c.active ? 1 : 0,
      c.blessings ? 1 : 0,
      c.household_id,
    ]);
  }
  const listed = new Set(circles.map((c) => c.household_id));
  await db.runAsync(
    `UPDATE circle_follow SET removed = 1, active = 0 WHERE household_id NOT IN (${[...listed].map(() => '?').join(',') || "''"})`,
    [...listed]
  );

  for (const f of await listFollows()) {
    if (f.removed || !f.active) continue;
    if (f.key.length !== KEY_BYTES) continue;

    // Who this person is: written again with each new key, and when they change it.
    const profile = myProfile();
    const sent = `${f.version}|${JSON.stringify(profile)}`;
    if (f.profileSent !== sent) {
      const record = {
        id: f.profileId,
        household_id: f.householdId,
        table_name: 'viewer',
        hlc: clock.now(),
        device_id: deviceId,
        deleted: false,
        key_version: f.version,
        payload: sealCircleItem(f.key, 'viewer', f.profileId, profile, getRandomBytes),
      };
      const pushed = await supabase().rpc('push_circle_records', { p_records: [record] });
      if (!pushed.error) await db.runAsync('UPDATE circle_follow SET profile_sent = ? WHERE household_id = ?', [sent, f.householdId]);
    }

    let after = f.cursor;
    for (;;) {
      const page = await supabase().rpc('pull_circle', { p_household: f.householdId, p_after: after, p_limit: 500 });
      if (page.error) throw new Error(friendlyError(page.error));
      const rows = (page.data ?? []) as PulledRow[];
      for (const r of rows) {
        after = Math.max(after, r.server_seq);
        if (!SHOWN.has(r.table_name)) continue;
        // Only their own blessings: what other relatives write stays between them and the parents.
        if (r.table_name === 'blessing' && (!me || r.author !== me)) continue;
        if (r.deleted) {
          // A parent hid it: the one who sent it keeps their own copy.
          if (r.table_name === 'blessing') continue;
          await db.runAsync('DELETE FROM circle_item WHERE id = ?', [r.id]);
          continue;
        }
        try {
          const item = openCircleItem(f.key, r.table_name, r.id, r.payload);
          await db.runAsync(
            `INSERT INTO circle_item (id, household_id, kind, data, author) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, data = excluded.data, author = excluded.author`,
            [r.id, f.householdId, r.table_name, JSON.stringify(item), r.author]
          );
        } catch {
          // Sealed with a key this phone doesn't have yet: it comes again with the new key.
          if (r.key_version === f.version) unreadable += 1;
        }
      }
      if (rows.length < 500) break;
    }
    await db.runAsync('UPDATE circle_follow SET pull_cursor = ?, synced_at = ? WHERE household_id = ?', [
      after,
      new Date().toISOString(),
      f.householdId,
    ]);
  }
  dbEvents.emit('circle_follow', 'circle_item');
  return { unreadable };
}

export type ItemRow = { id: string; household_id: string; kind: string; data: string; author: string | null };

export async function listItems(householdId: string): Promise<{ id: string; kind: string; data: Record<string, unknown>; author: string | null }[]> {
  const { db } = getDatabase();
  const rows = await db.getAllAsync<ItemRow>('SELECT * FROM circle_item WHERE household_id = ?', [householdId]);
  return rows.map((r) => {
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(r.data) as Record<string, unknown>;
    } catch {
      // Damaged: shown as empty.
    }
    return { id: r.id, kind: r.kind, data, author: r.author };
  });
}

/** Stops following a family. What it shared is removed from this phone too. */
export async function leaveCircle(householdId: string): Promise<void> {
  const { error } = await supabase().rpc('leave_circle', { p_household: householdId });
  if (error) throw new Error(friendlyError(error));
  await forgetFollow(householdId);
}

/** Only on this phone: for a family that already removed this person. */
export async function forgetFollow(householdId: string): Promise<void> {
  const { db } = getDatabase();
  await db.runAsync('DELETE FROM circle_item WHERE household_id = ?', [householdId]);
  await db.runAsync('DELETE FROM circle_follow WHERE household_id = ?', [householdId]);
  dbEvents.emit('circle_follow', 'circle_item');
}
