import type { SQLiteDatabase } from 'expo-sqlite';

/** Columns every synced table carries (see docs/ARCHITECTURE.md §5.1). */
const SYNC_COLS = `
  household_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  hlc TEXT NOT NULL,
  device_id TEXT NOT NULL`;

/**
 * Append-only list. Never edit a shipped migration; add a new one.
 * Index n moves the database from user_version n to n + 1.
 */
export const migrations: string[] = [
  // 1 — M0 foundation
  `
  CREATE TABLE app_setting (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);

  CREATE TABLE consent_record (
    id TEXT PRIMARY KEY NOT NULL,
    notice_version TEXT NOT NULL,
    granted_at TEXT NOT NULL,
    withdrawn_at TEXT
  );

  CREATE TABLE household (
    id TEXT PRIMARY KEY NOT NULL,
    nickname TEXT NOT NULL,
    region TEXT NOT NULL DEFAULT 'IN',${SYNC_COLS}
  );

  CREATE TABLE pregnancy (
    id TEXT PRIMARY KEY NOT NULL,
    lmp_date TEXT,
    due_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    delivered_at TEXT,${SYNC_COLS}
  );

  CREATE TABLE child (
    id TEXT PRIMARY KEY NOT NULL,
    nickname TEXT NOT NULL,
    birth_date TEXT NOT NULL,
    pregnancy_id TEXT,${SYNC_COLS}
  );

  CREATE TABLE change_log (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    row_id TEXT NOT NULL,
    op TEXT NOT NULL,
    hlc TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    pushed_at TEXT
  );

  CREATE TABLE sync_state (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `,

  // 2 — M1a kick counter
  `
  CREATE TABLE kick_session (
    id TEXT PRIMARY KEY NOT NULL,
    pregnancy_id TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    paused_at TEXT,
    paused_ms INTEGER NOT NULL DEFAULT 0,
    intensity TEXT,
    position TEXT,
    note TEXT,${SYNC_COLS}
  );
  CREATE INDEX kick_session_started ON kick_session (started_at);

  CREATE TABLE movement_event (
    id TEXT PRIMARY KEY NOT NULL,
    pregnancy_id TEXT NOT NULL,
    session_id TEXT,
    at TEXT NOT NULL,
    type TEXT,
    intensity TEXT,
    position TEXT,
    note TEXT,${SYNC_COLS}
  );
  CREATE INDEX movement_event_at ON movement_event (at);
  CREATE INDEX movement_event_session ON movement_event (session_id);
  `,
];

export async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < migrations.length) {
    const sql = migrations[version];
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
