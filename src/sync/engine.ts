/**
 * Moves encrypted rows between this phone and Supabase.
 *
 * Push: every local write adds a change_log entry. Pending entries are collapsed per row,
 *       the current row is encrypted with the family key and uploaded with `push_records`.
 * Pull: rows changed on the server since the last cursor are downloaded, decrypted and
 *       stored when their clock value is newer than the local copy.
 * The phone stays the source the screens read from, so everything works offline.
 */
import { getDatabase } from '@/db/client';
import { dbEvents } from '@/db/events';
import { applyRemoteRow, SYNCED_TABLES, type SyncedTable } from '@/db/write';
import { openRow, sealRow } from '@/crypto/familyKey';
import { syncCircleAsParent } from '@/features/circle/repo';
import { sendAlertsSoon, tellsPartner } from '@/features/notify/alerts';
import { supabase } from './supabase';

const PUSH_BATCH = 200;
const PULL_PAGE = 500;
/** Re-read a few rows before the cursor: a slow upload can commit with a lower number. */
const PULL_LOOKBACK = 50;

export type SyncState = { householdId: string | null; cursor: number; lastSyncedAt: string | null };

export async function readSyncState(): Promise<SyncState> {
  const { db } = getDatabase();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM sync_state WHERE key IN ('remote_household', 'pull_cursor', 'last_synced_at')"
  );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    householdId: map.get('remote_household') ?? null,
    cursor: Number(map.get('pull_cursor') ?? 0),
    lastSyncedAt: map.get('last_synced_at') ?? null,
  };
}

export async function writeSyncState(patch: Partial<Record<'remote_household' | 'pull_cursor' | 'last_synced_at', string | null>>) {
  const { db } = getDatabase();
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) await db.runAsync('DELETE FROM sync_state WHERE key = ?', [key]);
    else
      await db.runAsync(
        'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [key, value]
      );
  }
}

export async function pendingCount(): Promise<number> {
  const { db } = getDatabase();
  const r = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(DISTINCT table_name || row_id) AS n FROM change_log WHERE pushed_at IS NULL'
  );
  return r?.n ?? 0;
}

const isSynced = (t: string): t is SyncedTable => (SYNCED_TABLES as readonly string[]).includes(t);

export async function push(householdId: string, key: Uint8Array): Promise<number> {
  const { db } = getDatabase();
  let uploaded = 0;
  for (;;) {
    const pending = await db.getAllAsync<{ seq: number; table_name: string; row_id: string }>(
      'SELECT seq, table_name, row_id FROM change_log WHERE pushed_at IS NULL ORDER BY seq LIMIT 1000'
    );
    if (pending.length === 0) return uploaded;

    // Latest entry per row; the row itself holds its newest state.
    const latest = new Map<string, { table: string; id: string }>();
    for (const p of pending) latest.set(`${p.table_name}:${p.row_id}`, { table: p.table_name, id: p.row_id });

    const records: Record<string, unknown>[] = [];
    for (const { table, id } of latest.values()) {
      if (!isSynced(table)) continue;
      const row = await db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ?`, [id]);
      if (!row) continue;
      records.push({
        id,
        household_id: householdId,
        table_name: table,
        hlc: row.hlc,
        device_id: row.device_id,
        deleted: row.deleted_at != null,
        key_version: 1,
        payload: sealRow(key, table, id, { ...row, household_id: householdId }),
      });
    }

    for (let i = 0; i < records.length; i += PUSH_BATCH) {
      const { error } = await supabase().rpc('push_records', { p_records: records.slice(i, i + PUSH_BATCH) });
      if (error) throw error;
    }
    uploaded += records.length;
    if (tellsPartner(records)) sendAlertsSoon();

    const maxSeq = pending[pending.length - 1].seq;
    await db.runAsync('UPDATE change_log SET pushed_at = ? WHERE pushed_at IS NULL AND seq <= ?', [
      new Date().toISOString(),
      maxSeq,
    ]);
  }
}

type RemoteRecord = { id: string; table_name: string; hlc: string; payload: string; server_seq: number };

export async function pull(householdId: string, key: Uint8Array, fromCursor: number): Promise<{ applied: number; cursor: number; unreadable: number }> {
  let cursor = fromCursor;
  let after = Math.max(0, fromCursor - PULL_LOOKBACK);
  let applied = 0;
  let unreadable = 0;
  const touched = new Set<string>();

  for (;;) {
    const { data, error } = await supabase()
      .from('records')
      .select('id, table_name, hlc, payload, server_seq')
      .eq('household_id', householdId)
      .gt('server_seq', after)
      .order('server_seq', { ascending: true })
      .limit(PULL_PAGE);
    if (error) throw error;
    const page = (data ?? []) as RemoteRecord[];

    for (const rec of page) {
      after = Math.max(after, rec.server_seq);
      cursor = Math.max(cursor, rec.server_seq);
      if (!isSynced(rec.table_name)) continue; // from a newer app version
      let row: Record<string, unknown>;
      try {
        row = openRow(key, rec.table_name, rec.id, rec.payload);
      } catch {
        unreadable += 1; // wrong key or damaged: never applied
        continue;
      }
      if (row.id !== rec.id) {
        unreadable += 1;
        continue;
      }
      if (await applyRemoteRow(rec.table_name, row)) {
        applied += 1;
        touched.add(rec.table_name);
      }
    }
    if (page.length < PULL_PAGE) break;
  }

  if (touched.size) dbEvents.emit(...touched);
  return { applied, cursor, unreadable };
}

/**
 * One full round: upload local changes, then download the partner's, then bring the family circle's shared copy
 * up to date (after downloading, so a circle key the partner just changed is used). A problem with the circle
 * never stops the family's own sync: it is reported in `circleError` instead.
 */
export async function syncOnce(
  key: Uint8Array
): Promise<{ uploaded: number; applied: number; unreadable: number; circleError: string | null }> {
  const state = await readSyncState();
  if (!state.householdId) throw new Error('Sync is not turned on.');
  const uploaded = await push(state.householdId, key);
  const { applied, cursor, unreadable } = await pull(state.householdId, key, state.cursor);
  await writeSyncState({ pull_cursor: String(cursor), last_synced_at: new Date().toISOString() });
  let circleError: string | null = null;
  try {
    await syncCircleAsParent(state.householdId);
  } catch (e) {
    circleError = e instanceof Error ? e.message : String(e);
  }
  return { uploaded, applied, unreadable, circleError };
}

/** Checks a key against the family's own record on the server. */
export async function keyOpensHousehold(householdId: string, key: Uint8Array): Promise<boolean> {
  const { data, error } = await supabase()
    .from('records')
    .select('id, table_name, payload')
    .eq('household_id', householdId)
    .eq('table_name', 'household')
    .limit(1);
  if (error) throw error;
  const rec = data?.[0] as { id: string; table_name: string; payload: string } | undefined;
  if (!rec) return true; // nothing uploaded yet: nothing to check against
  try {
    openRow(key, rec.table_name, rec.id, rec.payload);
    return true;
  } catch {
    return false;
  }
}
