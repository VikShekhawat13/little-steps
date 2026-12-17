import * as Notifications from 'expo-notifications';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { destroyDatabase, getDatabase } from '@/db/client';
import { PRIVATE_TABLES, SYNCED_TABLES } from '@/db/write';
import { uuidv7 } from '@/lib/ids';
import { today } from '@/lib/dates';
import { NOTICE_VERSION } from './notice';

export type ConsentRecord = { id: string; notice_version: string; granted_at: string; withdrawn_at: string | null };

export async function getCurrentConsent(): Promise<ConsentRecord | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<ConsentRecord>(
    'SELECT * FROM consent_record WHERE withdrawn_at IS NULL AND notice_version = ? ORDER BY granted_at DESC LIMIT 1',
    [NOTICE_VERSION]
  );
}

export async function grantConsent(): Promise<void> {
  const { db } = getDatabase();
  await db.runAsync('INSERT INTO consent_record (id, notice_version, granted_at) VALUES (?, ?, ?)', [
    uuidv7(),
    NOTICE_VERSION,
    new Date().toISOString(),
  ]);
}

/** GDPR Art. 15/20, DPDPA s.11: a complete, readable copy of everything the user entered. */
export async function exportAllData(): Promise<void> {
  const { db } = getDatabase();
  const data: Record<string, unknown[]> = {};
  for (const table of [...SYNCED_TABLES, ...PRIVATE_TABLES, 'consent_record', 'app_setting', 'usage_event']) {
    const rows = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table}`);
    // The circle key is a secret, not something the user entered: it stays out of the copy.
    data[table] = table === 'circle_setting' ? rows.map(({ circle_key: _key, ...rest }) => rest) : rows;
  }
  const payload = {
    app: 'Little Steps',
    format: 1,
    exported_at: new Date().toISOString(),
    notice_version: NOTICE_VERSION,
    data,
  };

  const file = new File(Paths.cache, `little-steps-export-${today()}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(payload, null, 2));

  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Save your Little Steps data',
    UTI: 'public.json',
  });
}

/** GDPR Art. 17, DPDPA s.12: erase everything on this phone (and, from M2, on the server). */
export async function deleteEverything(): Promise<void> {
  if (Platform.OS !== 'web') {
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
  }
  try {
    for (const f of Paths.cache.list()) {
      if (f instanceof File && f.name.startsWith('little-steps-export-')) f.delete();
    }
  } catch {
    // Trouble with an old export file must not stop the database from being erased.
  }
  await destroyDatabase();
}

/** Separate consents for the optional extras: backup & partner sync, and usage statistics. */
export async function getOptionalConsent(version: string): Promise<ConsentRecord | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<ConsentRecord>(
    'SELECT * FROM consent_record WHERE withdrawn_at IS NULL AND notice_version = ? ORDER BY granted_at DESC LIMIT 1',
    [version]
  );
}

export async function grantOptionalConsent(version: string): Promise<void> {
  const { db } = getDatabase();
  await db.runAsync('INSERT INTO consent_record (id, notice_version, granted_at) VALUES (?, ?, ?)', [
    uuidv7(),
    version,
    new Date().toISOString(),
  ]);
}

export async function withdrawOptionalConsent(version: string): Promise<void> {
  const { db } = getDatabase();
  await db.runAsync('UPDATE consent_record SET withdrawn_at = ? WHERE notice_version = ? AND withdrawn_at IS NULL', [
    new Date().toISOString(),
    version,
  ]);
}
