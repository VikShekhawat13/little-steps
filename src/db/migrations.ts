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

  // 3 — M1: contractions, appointments, checklists, vaccines & tests, baby logs, mood journal
  `
  CREATE TABLE contraction (
    id TEXT PRIMARY KEY NOT NULL,
    pregnancy_id TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    note TEXT,${SYNC_COLS}
  );
  CREATE INDEX contraction_started ON contraction (started_at);

  CREATE TABLE appointment (
    id TEXT PRIMARY KEY NOT NULL,
    starts_at TEXT NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    place TEXT,
    note TEXT,
    reminder_minutes INTEGER,${SYNC_COLS}
  );
  CREATE INDEX appointment_starts ON appointment (starts_at);

  CREATE TABLE appointment_question (
    id TEXT PRIMARY KEY NOT NULL,
    appointment_id TEXT NOT NULL,
    text TEXT NOT NULL,
    asked INTEGER NOT NULL DEFAULT 0,
    sort INTEGER NOT NULL DEFAULT 0,${SYNC_COLS}
  );
  CREATE INDEX appointment_question_parent ON appointment_question (appointment_id);

  CREATE TABLE checklist (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    kind TEXT NOT NULL,
    template_ref TEXT,
    sort INTEGER NOT NULL DEFAULT 0,${SYNC_COLS}
  );

  CREATE TABLE checklist_item (
    id TEXT PRIMARY KEY NOT NULL,
    checklist_id TEXT NOT NULL,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    done_at TEXT,
    due_date TEXT,
    quantity INTEGER,
    price REAL,
    sort INTEGER NOT NULL DEFAULT 0,${SYNC_COLS}
  );
  CREATE INDEX checklist_item_parent ON checklist_item (checklist_id);

  CREATE TABLE schedule_item (
    id TEXT PRIMARY KEY NOT NULL,
    subject TEXT NOT NULL,
    subject_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    due_after TEXT,
    when_label TEXT,
    due_date TEXT,
    status TEXT NOT NULL DEFAULT 'planned',
    done_date TEXT,
    note TEXT,
    template_ref TEXT,
    sort INTEGER NOT NULL DEFAULT 0,${SYNC_COLS}
  );
  CREATE INDEX schedule_item_subject ON schedule_item (subject_id);

  CREATE TABLE baby_log (
    id TEXT PRIMARY KEY NOT NULL,
    child_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    at TEXT NOT NULL,
    ended_at TEXT,
    method TEXT,
    amount_ml INTEGER,
    name TEXT,
    dose TEXT,
    note TEXT,${SYNC_COLS}
  );
  CREATE INDEX baby_log_at ON baby_log (at);

  CREATE TABLE journal_entry (
    id TEXT PRIMARY KEY NOT NULL,
    at TEXT NOT NULL,
    mood INTEGER,
    note TEXT,${SYNC_COLS}
  );

  -- An older app skips records of tables it doesn't know. Start the download again from the
  -- beginning, so nothing the other phone added before this update is missed.
  DELETE FROM sync_state WHERE key = 'pull_cursor';
  `,

  // 4 — New-parent version: nappy details, baby notes, growth, firsts. Usage statistics wait here (only if turned on).
  `
  ALTER TABLE baby_log ADD COLUMN stool_color TEXT;
  ALTER TABLE baby_log ADD COLUMN stool_texture TEXT;
  ALTER TABLE baby_log ADD COLUMN stool_size TEXT;

  -- Movements remembered afterwards. They have no exact time, so they are a number, not invented taps.
  ALTER TABLE kick_session ADD COLUMN added_count INTEGER NOT NULL DEFAULT 0;

  CREATE TABLE baby_note (
    id TEXT PRIMARY KEY NOT NULL,
    child_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    at TEXT NOT NULL,
    value REAL,
    unit TEXT,
    minutes INTEGER,
    note TEXT,${SYNC_COLS}
  );
  CREATE INDEX baby_note_at ON baby_note (at);

  CREATE TABLE growth (
    id TEXT PRIMARY KEY NOT NULL,
    child_id TEXT NOT NULL,
    measured_on TEXT NOT NULL,
    weight_g INTEGER,
    length_mm INTEGER,
    head_mm INTEGER,
    note TEXT,${SYNC_COLS}
  );

  CREATE TABLE milestone (
    id TEXT PRIMARY KEY NOT NULL,
    child_id TEXT NOT NULL,
    title TEXT NOT NULL,
    template_ref TEXT,
    happened_on TEXT NOT NULL,
    note TEXT,${SYNC_COLS}
  );

  CREATE TABLE usage_event (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    props_json TEXT NOT NULL,
    at TEXT NOT NULL
  );

  -- Read everything again: the version before this one skipped the new tables and columns.
  DELETE FROM sync_state WHERE key = 'pull_cursor';
  `,

  // 5 — Baby tracking: timers for feeds and activities, and "details later".
  `
  -- 1 while a feed, pumping or activity timer runs. A sleep runs for as long as it has no end.
  ALTER TABLE baby_log ADD COLUMN timer INTEGER;
  -- When details were added or declined. Until then the entry may offer "Add details".
  ALTER TABLE baby_log ADD COLUMN details_at TEXT;
  UPDATE baby_log SET details_at = at;

  -- Phone only: entries saved with one tap here, so only this phone asks about them, and only once.
  CREATE TABLE detail_wait (
    log_id TEXT PRIMARY KEY NOT NULL,
    saved_at TEXT NOT NULL,
    asked INTEGER NOT NULL DEFAULT 0
  );

  DELETE FROM sync_state WHERE key = 'pull_cursor';
  `,

  // 6 — Expecting together: who is who, names, letters, and numbers for the day.
  `
  CREATE TABLE person (
    id TEXT PRIMARY KEY NOT NULL,
    role TEXT NOT NULL,${SYNC_COLS}
  );

  -- A name one parent suggests. The other parent's answer is kept in the same row.
  CREATE TABLE baby_name (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    reason TEXT,
    suggested_by TEXT NOT NULL,
    answer TEXT,
    answer_by TEXT,
    answered_at TEXT,${SYNC_COLS}
  );

  CREATE TABLE birth_contact (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    label TEXT NOT NULL,
    phone TEXT NOT NULL,${SYNC_COLS}
  );

  -- Letters to the baby. Shared ones sync; the others stay on the phone they were written on.
  CREATE TABLE letter (
    id TEXT PRIMARY KEY NOT NULL,
    at TEXT NOT NULL,
    author TEXT NOT NULL,
    body TEXT NOT NULL,${SYNC_COLS}
  );
  CREATE TABLE my_letter (
    id TEXT PRIMARY KEY NOT NULL,
    at TEXT NOT NULL,
    author TEXT NOT NULL,
    body TEXT NOT NULL,${SYNC_COLS}
  );

  DELETE FROM sync_state WHERE key = 'pull_cursor';
  `,

  // 7 — Suggestions a parent sends us. Kept on this phone so they can see what they sent; never synced.
  `
  CREATE TABLE suggestion (
    id TEXT PRIMARY KEY NOT NULL,
    at TEXT NOT NULL,
    kind TEXT NOT NULL,
    body TEXT NOT NULL,
    may_contact INTEGER NOT NULL DEFAULT 0,
    sent_at TEXT
  );
  `,

  // 8 — Family circle. circle_setting syncs between the parents (it holds the circle key, so it is only ever
  // uploaded encrypted with the family key). circle_sent stays on this phone: what was last shared with relatives.
  `
  CREATE TABLE circle_setting (
    id TEXT PRIMARY KEY NOT NULL,
    circle_key TEXT NOT NULL,
    key_version INTEGER NOT NULL DEFAULT 1,
    share TEXT NOT NULL DEFAULT '{}',
    blessings INTEGER NOT NULL DEFAULT 1,
    links TEXT NOT NULL DEFAULT '[]',${SYNC_COLS}
  );
  CREATE TABLE circle_sent (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    hash TEXT NOT NULL
  );
  `,

  // 9 — Family circle on a relative's phone: the families they follow, and what those families share.
  // Never synced from here; refreshed from the server (see src/features/circle/viewer.ts).
  `
  CREATE TABLE circle_follow (
    household_id TEXT PRIMARY KEY NOT NULL,
    circle_key TEXT NOT NULL,
    key_version INTEGER NOT NULL DEFAULT 1,
    joined_at TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    removed INTEGER NOT NULL DEFAULT 0,
    blessings INTEGER NOT NULL DEFAULT 1,
    pull_cursor INTEGER NOT NULL DEFAULT 0,
    profile_id TEXT NOT NULL,
    profile_sent TEXT,
    synced_at TEXT
  );
  CREATE TABLE circle_item (
    id TEXT PRIMARY KEY NOT NULL,
    household_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    data TEXT NOT NULL,
    author TEXT
  );
  `,

  // 10 — A parent's own weight, activity, sleep and water. my_entry never leaves the phone. parent_entry holds a copy
  // of the kinds (and moods, without the words) a parent chose to share with the other parent, with the same id.
  `
  CREATE TABLE my_entry (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    at TEXT NOT NULL,
    value INTEGER,
    detail TEXT,${SYNC_COLS}
  );
  CREATE INDEX my_entry_at ON my_entry (kind, at);
  CREATE TABLE parent_entry (
    id TEXT PRIMARY KEY NOT NULL,
    person_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    at TEXT NOT NULL,
    value INTEGER,
    detail TEXT,${SYNC_COLS}
  );
  CREATE INDEX parent_entry_at ON parent_entry (person_id, kind, at);

  -- An older app skips records of tables it doesn't know: read the cloud copy again from the beginning.
  DELETE FROM sync_state WHERE key = 'pull_cursor';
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
