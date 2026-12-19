/**
 * Family circle on a parent's phone: the circle key, the shared copy and a new key after someone is removed.
 *
 * - The circle key lives in circle_setting, which syncs between the parents encrypted with the family key.
 * - The shared copy is rebuilt from this phone's data each time sync runs. Only items that changed are uploaded,
 *   and items that are no longer shared are deleted from the server. A new key uploads everything again.
 * - Nothing here runs until a parent opens Family circle for the first time.
 */
import { getRandomBytes } from 'expo-crypto';
import { base64, base64urlnopad } from '@scure/base';

import {
  checkNumber,
  keyFingerprint,
  openCircleItem,
  openRequestDetails,
  sealCircleItem,
  sealCircleKey,
} from '@/crypto/circle';
import { circleLink, encodeCircleInvite } from '@/crypto/codes';
import { KEY_BYTES } from '@/crypto/box';
import { getDatabase } from '@/db/client';
import { insertRow, updateRow } from '@/db/write';
import { friendlyError, supabase } from '@/sync/supabase';
import { listChildren } from '@/features/household/repo';
import { sendAlertsSoon } from '@/features/notify/alerts';
import { pullBlessings } from './blessings';
import { buildCircleItems, planCirclePush, readHeld, readShare, type CircleShare, type CircleSource } from './items';
import { readProfile, type Profile } from './people';

export type CircleSetting = {
  key: Uint8Array;
  version: number;
  share: CircleShare;
  /** Baby is here, but relatives aren't told yet. */
  held: boolean;
  blessings: boolean;
};

type SettingRow = { circle_key: string; key_version: number; share: string; blessings: number };

export async function getCircleSetting(householdId: string): Promise<CircleSetting | null> {
  const { db } = getDatabase();
  const row = await db.getFirstAsync<SettingRow>(
    'SELECT circle_key, key_version, share, blessings FROM circle_setting WHERE id = ? AND deleted_at IS NULL',
    [householdId]
  );
  if (!row) return null;
  const key = base64.decode(row.circle_key);
  if (key.length !== KEY_BYTES) return null;
  return { key, version: row.key_version, share: readShare(row.share), held: readHeld(row.share), blessings: row.blessings === 1 };
}

/** The first time a parent opens Family circle. The partner's phone gets the same key through sync. */
export async function ensureCircle(householdId: string): Promise<CircleSetting> {
  const existing = await getCircleSetting(householdId);
  if (existing) return existing;
  await insertRow(
    'circle_setting',
    householdId,
    { circle_key: base64.encode(getRandomBytes(KEY_BYTES)), key_version: 1, share: '{}', blessings: 1 },
    householdId
  );
  return (await getCircleSetting(householdId))!;
}

export async function setCircleShare(householdId: string, patch: Partial<CircleShare>): Promise<void> {
  const current = await ensureCircle(householdId);
  await updateRow('circle_setting', householdId, { share: shareJson({ ...current.share, ...patch }, current.held) });
}

const shareJson = (share: CircleShare, held: boolean) => JSON.stringify(held ? { ...share, arrival_held: true } : share);

/** "Tell the family circle later" when baby arrives, and telling them after all. Does nothing without a circle. */
export async function holdArrivalNews(householdId: string, held: boolean): Promise<void> {
  const current = await getCircleSetting(householdId);
  if (current && current.held !== held) await updateRow('circle_setting', householdId, { share: shareJson(current.share, held) });
}

export async function setCircleBlessings(householdId: string, on: boolean): Promise<void> {
  await ensureCircle(householdId);
  const { error } = await supabase().rpc('set_circle_blessings', { p_household: householdId, p_on: on });
  if (error) throw new Error(friendlyError(error));
  await updateRow('circle_setting', householdId, { blessings: on ? 1 : 0 });
}

/** Seals the current circle key for one relative's phone, for approving their request. */
export async function sealForViewer(householdId: string, publicKey: string): Promise<string> {
  const s = await ensureCircle(householdId);
  return sealCircleKey(s.key, s.version, publicKey, getRandomBytes);
}

/** Only what the shared copy may use, read straight from this phone. */
export async function loadCircleSource(): Promise<CircleSource> {
  const { db } = getDatabase();
  const live = 'deleted_at IS NULL';
  const household = await db.getFirstAsync<{ nickname: string }>(`SELECT nickname FROM household WHERE ${live} LIMIT 1`);
  const pregnancy = await db.getFirstAsync<{ due_date: string }>(
    `SELECT due_date FROM pregnancy WHERE ${live} ORDER BY created_at DESC LIMIT 1`
  );
  // Back in the pregnancy view, the babies that are kept stay out of the shared copy too.
  const child = (await listChildren()).length
    ? await db.getFirstAsync<{ nickname: string; birth_date: string }>(
        `SELECT nickname, birth_date FROM child WHERE ${live} ORDER BY created_at DESC LIMIT 1`
      )
    : null;
  const bag = await db.getFirstAsync<{ done: number | null; total: number }>(
    `SELECT SUM(i.done) AS done, COUNT(*) AS total FROM checklist_item i
     JOIN checklist c ON c.id = i.checklist_id AND c.deleted_at IS NULL AND c.kind = 'hospital_bag'
     WHERE i.deleted_at IS NULL`
  );
  return {
    nickname: household?.nickname ?? null,
    pregnancy: pregnancy ?? null,
    child: child ?? null,
    appointments: await db.getAllAsync(`SELECT starts_at, kind FROM appointment WHERE ${live}`),
    bag: bag && bag.total > 0 ? { done: bag.done ?? 0, total: bag.total } : null,
    vaccines: await db.getAllAsync(
      `SELECT name, due_date, status FROM schedule_item WHERE ${live} AND subject = 'child' AND kind = 'vaccine'`
    ),
    firsts: await db.getAllAsync(`SELECT id, title, happened_on FROM milestone WHERE ${live}`),
    growth: await db.getAllAsync(`SELECT id, measured_on, weight_g, length_mm FROM growth WHERE ${live}`),
    letters: await db.getAllAsync(`SELECT id, at, body FROM letter WHERE ${live}`),
  };
}

const PUSH_BATCH = 200;

/** Brings the shared copy on the server up to date. Returns how many items went up. */
/** After each sync on a parent's phone: share what changed, then bring down new blessings. */
export async function syncCircleAsParent(householdId: string): Promise<void> {
  await pushCircle(householdId);
  const setting = await getCircleSetting(householdId);
  if (setting) await pullBlessings(householdId, setting.key);
}

export async function pushCircle(householdId: string): Promise<number> {
  const setting = await getCircleSetting(householdId);
  if (!setting) return 0;
  const { db, deviceId, clock } = getDatabase();

  const items = buildCircleItems(await loadCircleSource(), setting.share, Date.now(), setting.held);
  const sentRows = await db.getAllAsync<{ id: string; kind: string; hash: string }>('SELECT id, kind, hash FROM circle_sent');
  const sent = new Map(sentRows.map((r) => [r.id, { kind: r.kind, hash: r.hash }]));
  const plan = planCirclePush(householdId, items, sent, keyFingerprint(setting.key));
  if (plan.length === 0) return 0;

  for (let i = 0; i < plan.length; i += PUSH_BATCH) {
    const batch = plan.slice(i, i + PUSH_BATCH);
    const records = batch.map((p) => ({
      id: p.id,
      household_id: householdId,
      table_name: p.kind,
      hlc: clock.now(),
      device_id: deviceId,
      deleted: p.deleted,
      key_version: setting.version,
      payload: sealCircleItem(setting.key, p.kind, p.id, p.data, getRandomBytes),
    }));
    const { error } = await supabase().rpc('push_circle_records', { p_records: records });
    if (error) throw new Error(friendlyError(error));
    sendAlertsSoon();
    for (const p of batch) {
      await db.runAsync(
        'INSERT INTO circle_sent (id, kind, hash) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, hash = excluded.hash',
        [p.id, p.kind, p.hash]
      );
    }
  }
  return plan.length;
}

type Member = { user_id: string; role: string; public_key: string | null };

/**
 * A new circle key, sealed for everyone still in the circle, then the whole shared copy again with it.
 * Called right after someone is removed, so the key they had opens nothing new.
 */
export async function rotateCircleKey(householdId: string): Promise<void> {
  const setting = await ensureCircle(householdId);
  const { data, error } = await supabase().rpc('circle_members', { p_household: householdId });
  if (error) throw new Error(friendlyError(error));
  const viewers = ((data ?? []) as Member[]).filter((m) => m.role === 'viewer' && m.public_key);
  const key = getRandomBytes(KEY_BYTES);
  const version = setting.version + 1;
  const keys = viewers.map((v) => ({ user_id: v.user_id, sealed_key: sealCircleKey(key, version, v.public_key!, getRandomBytes) }));
  const rotated = await supabase().rpc('rotate_circle_key', { p_household: householdId, p_version: version, p_keys: keys });
  if (rotated.error) throw new Error(friendlyError(rotated.error));
  await updateRow('circle_setting', householdId, { circle_key: base64.encode(key), key_version: version });
  await pushCircle(householdId);
}

/** Takes a relative out of the circle, then changes the key for everyone else. */
export async function removeFromCircle(householdId: string, userId: string): Promise<void> {
  const { error } = await supabase().rpc('remove_circle_member', { p_household: householdId, p_user: userId });
  if (error) throw new Error(friendlyError(error));
  await rotateCircleKey(householdId);
}

// ---------------------------------------------------------------------------
// Inviting, and who is in the circle
// ---------------------------------------------------------------------------

type LinkEntry = { token: string; expires_at: string };
/** Links stay readable for a week after they expire, so a late request can still be read. */
const LINK_GRACE_MS = 8 * 86_400_000;

function readLinks(json: string | null | undefined, now = Date.now()): LinkEntry[] {
  try {
    const list = JSON.parse(json ?? '[]') as LinkEntry[];
    return Array.isArray(list)
      ? list.filter((l) => typeof l?.token === 'string' && Date.parse(l.expires_at) + LINK_GRACE_MS > now)
      : [];
  } catch {
    return [];
  }
}

async function storedLinks(householdId: string): Promise<LinkEntry[]> {
  const { db } = getDatabase();
  const row = await db.getFirstAsync<{ links: string }>('SELECT links FROM circle_setting WHERE id = ?', [householdId]);
  return readLinks(row?.links);
}

const newToken = () => base64urlnopad.encode(getRandomBytes(32));

/** A one-time QR for showing in person. It carries the circle key, never the family key. */
export async function createCircleQr(householdId: string): Promise<{ text: string; expiresAt: string }> {
  const s = await ensureCircle(householdId);
  const token = newToken();
  const { data, error } = await supabase().rpc('create_circle_invite', { p_household: householdId, p_token: token, p_kind: 'qr' });
  if (error) throw new Error(friendlyError(error));
  return { text: encodeCircleInvite({ token, version: s.version, key: s.key }), expiresAt: String(data) };
}

/**
 * A one-time link to send by message. It carries no key: whoever opens it can only ask to join.
 * The token is kept in circle_setting, so both parents' phones can read who is asking.
 */
export async function createCircleLink(householdId: string): Promise<{ url: string; expiresAt: string }> {
  await ensureCircle(householdId);
  const token = newToken();
  const { data, error } = await supabase().rpc('create_circle_invite', { p_household: householdId, p_token: token, p_kind: 'link' });
  if (error) throw new Error(friendlyError(error));
  const links = [...(await storedLinks(householdId)), { token, expires_at: String(data) }];
  await updateRow('circle_setting', householdId, { links: JSON.stringify(links) });
  return { url: circleLink(token), expiresAt: String(data) };
}

export type CirclePerson = { userId: string; profile: Profile | null; joinedAt: string };
export type CircleRequest = { id: string; publicKey: string; profile: Profile | null; check: string | null; createdAt: string };

type PulledRow = { id: string; table_name: string; payload: string; author: string | null; server_seq: number; deleted: boolean };

/** Who the relatives say they are, from their own encrypted 'viewer' entries. */
async function loadProfiles(householdId: string, key: Uint8Array): Promise<Map<string, Profile>> {
  const out = new Map<string, Profile>();
  let after = 0;
  for (;;) {
    const { data, error } = await supabase().rpc('pull_circle', { p_household: householdId, p_after: after, p_limit: 500 });
    if (error) throw new Error(friendlyError(error));
    const page = (data ?? []) as PulledRow[];
    for (const r of page) {
      after = Math.max(after, r.server_seq);
      if (r.table_name !== 'viewer' || r.deleted || !r.author) continue;
      try {
        out.set(r.author, readProfile(openCircleItem(key, 'viewer', r.id, r.payload)));
      } catch {
        // Written with an older circle key: their phone writes it again with the new one.
      }
    }
    if (page.length < 500) return out;
  }
}

/** Everyone in the circle, and the requests waiting for a parent's answer. */
export async function loadCircle(householdId: string): Promise<{ people: CirclePerson[]; requests: CircleRequest[] }> {
  const s = await ensureCircle(householdId);
  const members = await supabase().rpc('circle_members', { p_household: householdId });
  if (members.error) throw new Error(friendlyError(members.error));
  const waiting = await supabase().rpc('circle_requests_for', { p_household: householdId });
  if (waiting.error) throw new Error(friendlyError(waiting.error));
  const profiles = await loadProfiles(householdId, s.key);
  const links = await storedLinks(householdId);

  const people = ((members.data ?? []) as (Member & { joined_at: string })[])
    .filter((m) => m.role === 'viewer')
    .map((m) => ({ userId: m.user_id, profile: profiles.get(m.user_id) ?? null, joinedAt: m.joined_at }));

  const requests = ((waiting.data ?? []) as { id: string; public_key: string; details: string; created_at: string }[]).map((r) => {
    for (const l of links) {
      try {
        const profile = readProfile(openRequestDetails(l.token, r.details));
        return { id: r.id, publicKey: r.public_key, profile, check: checkNumber(l.token, r.public_key), createdAt: r.created_at };
      } catch {
        // Not this link.
      }
    }
    return { id: r.id, publicKey: r.public_key, profile: null, check: null, createdAt: r.created_at };
  });
  return { people, requests };
}

export async function approveRequest(householdId: string, request: CircleRequest): Promise<void> {
  const sealed = await sealForViewer(householdId, request.publicKey);
  const { error } = await supabase().rpc('approve_circle_request', { p_request: request.id, p_sealed_key: sealed });
  if (error) throw new Error(friendlyError(error));
}

export async function declineRequest(requestId: string): Promise<void> {
  const { error } = await supabase().rpc('decline_circle_request', { p_request: requestId });
  if (error) throw new Error(friendlyError(error));
}
