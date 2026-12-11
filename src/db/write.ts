import { uuidv7 } from '@/lib/ids';
import { createSerialQueue } from '@/lib/serial';
import { getDatabase } from './client';
import { dbEvents } from './events';

/**
 * Tables whose rows sync between the household's phones. Adding a table here also
 * puts it in "Export my data" and makes it available to the shared observation helpers.
 */
export const SYNCED_TABLES = ['household', 'pregnancy', 'child', 'kick_session', 'movement_event'] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

type Value = string | number | null;
type Values = Record<string, Value>;

const SAFE_IDENT = /^[a-z_]+$/;
function assertIdents(names: string[]) {
  for (const n of names) if (!SAFE_IDENT.test(n)) throw new Error(`Bad column name: ${n}`);
}

const nowIso = () => new Date().toISOString();

/** All synced writes go through one queue so transactions never overlap. */
const serial = createSerialQueue();

/**
 * The only way features write synced data. Each write sets the sync columns,
 * appends to the change log in the same transaction, and notifies screens.
 */
export async function insertRow(
  table: SyncedTable,
  householdId: string,
  values: Values,
  id: string = uuidv7()
): Promise<string> {
  const { db, deviceId, clock } = getDatabase();
  const ts = nowIso();
  const hlc = clock.now();
  const row: Values = {
    ...values,
    id,
    household_id: householdId,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    hlc,
    device_id: deviceId,
  };
  const cols = Object.keys(row);
  assertIdents(cols);
  await serial(() => db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      cols.map((k) => row[k])
    );
    await logChange(table, id, 'upsert', hlc, row);
  }));
  dbEvents.emit(table);
  return id;
}

export async function updateRow(table: SyncedTable, id: string, patch: Values): Promise<void> {
  const { db, deviceId, clock } = getDatabase();
  const hlc = clock.now();
  const full: Values = { ...patch, updated_at: nowIso(), hlc, device_id: deviceId };
  const cols = Object.keys(full);
  assertIdents(cols);
  await serial(() => db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      [...cols.map((k) => full[k]), id]
    );
    await logChange(table, id, 'upsert', hlc, { id, ...full });
  }));
  dbEvents.emit(table);
}

export async function softDeleteRow(table: SyncedTable, id: string): Promise<void> {
  const { db, deviceId, clock } = getDatabase();
  const hlc = clock.now();
  const ts = nowIso();
  await serial(() => db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE ${table} SET deleted_at = ?, updated_at = ?, hlc = ?, device_id = ? WHERE id = ?`,
      [ts, ts, hlc, deviceId, id]
    );
    await logChange(table, id, 'delete', hlc, { id, deleted_at: ts });
  }));
  dbEvents.emit(table);
}

async function logChange(table: string, rowId: string, op: 'upsert' | 'delete', hlc: string, payload: Values) {
  const { db } = getDatabase();
  await db.runAsync(
    'INSERT INTO change_log (table_name, row_id, op, hlc, payload_json) VALUES (?, ?, ?, ?, ?)',
    [table, rowId, op, hlc, JSON.stringify(payload)]
  );
}
