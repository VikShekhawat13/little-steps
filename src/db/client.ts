import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';

import { randomHex, uuidv7 } from '@/lib/ids';
import { HybridClock } from '@/sync/hlc';
import { migrate } from './migrations';

const DB_NAME = 'littlesteps.db';
const KEY_NAME = 'littlesteps.dbkey.v1';

export type Database = {
  db: SQLite.SQLiteDatabase;
  deviceId: string;
  clock: HybridClock;
  encrypted: boolean;
};

let current: Database | null = null;

export function getDatabase(): Database {
  if (!current) throw new Error('Database is not open yet');
  return current;
}

async function getOrCreateKey(): Promise<string> {
  const existing = await SecureStore.getItemAsync(KEY_NAME);
  if (existing) return existing;
  const key = randomHex(32);
  await SecureStore.setItemAsync(KEY_NAME, key, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return key;
}

/**
 * Opens the SQLCipher-encrypted database with a 256-bit key kept in Android Keystore / iOS Keychain.
 * Release builds refuse to run without SQLCipher. Expo Go (development only) has no SQLCipher,
 * so there the database is plain and a warning is logged.
 */
export async function openDatabase(): Promise<Database> {
  if (current) return current;

  const key = await getOrCreateKey();
  const db = await SQLite.openDatabaseAsync(DB_NAME);

  const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  const encrypted = cipher != null;
  if (encrypted) {
    await db.execAsync(`PRAGMA key = "x'${key}'"`);
  } else if (!__DEV__) {
    await db.closeAsync();
    throw new Error('Encrypted storage is not available in this build.');
  } else {
    console.warn('[db] SQLCipher not available (Expo Go?). Using an UNENCRYPTED dev database.');
  }

  // Fails with "file is not a database" if the key is wrong.
  await db.getFirstAsync('SELECT count(*) AS n FROM sqlite_master');
  await db.execAsync('PRAGMA journal_mode = WAL');
  await migrate(db);

  let deviceRow = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM sync_state WHERE key = 'device_id'"
  );
  if (!deviceRow) {
    deviceRow = { value: uuidv7() };
    await db.runAsync("INSERT INTO sync_state (key, value) VALUES ('device_id', ?)", deviceRow.value);
  }

  current = { db, deviceId: deviceRow.value, clock: new HybridClock(deviceRow.value), encrypted };
  return current;
}

/** Erases the local database and its key. Used by "Delete everything". */
export async function destroyDatabase(): Promise<void> {
  if (current) {
    await current.db.closeAsync();
    current = null;
  }
  try {
    await SQLite.deleteDatabaseAsync(DB_NAME);
  } catch (e) {
    console.warn('[db] delete failed', e);
  }
  await SecureStore.deleteItemAsync(KEY_NAME);
}
