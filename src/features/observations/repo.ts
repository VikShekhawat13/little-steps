import { getDatabase } from '@/db/client';
import type { SyncedTable } from '@/db/write';

/**
 * Shared reads for "timestamped event" tables. Each such table has a time column
 * (e.g. `at` or `started_at`) and the usual sync columns.
 */
export async function listEventsBetween<T>(
  table: SyncedTable,
  timeColumn: string,
  fromIso: string,
  toIso: string,
  extraWhere = '',
  params: (string | number | null)[] = []
): Promise<T[]> {
  if (!/^[a-z_]+$/.test(timeColumn)) throw new Error(`Bad column name: ${timeColumn}`);
  const { db } = getDatabase();
  return db.getAllAsync<T>(
    `SELECT * FROM ${table}
     WHERE deleted_at IS NULL AND ${timeColumn} >= ? AND ${timeColumn} < ? ${extraWhere ? `AND (${extraWhere})` : ''}
     ORDER BY ${timeColumn}`,
    [fromIso, toIso, ...params]
  );
}

/** Start of a local day as an ISO (UTC) timestamp, for range queries. */
export function startOfLocalDayIso(isoDay: string): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  return new Date(y, m - 1, d).toISOString();
}
