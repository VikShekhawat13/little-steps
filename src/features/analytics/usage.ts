import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { AppState, Platform } from 'react-native';

import { getDatabase } from '@/db/client';
import { grantOptionalConsent, withdrawOptionalConsent } from '@/features/privacy/repo';
import { useSettings } from '@/features/settings/store';
import { createSerialQueue } from '@/lib/serial';
import { allowedProps, buildBatch, type UsageEvent, type UsageEvents } from './events';

/**
 * Optional, anonymous usage statistics, sent to PostHog (EU). Off until a parent turns them on.
 *
 * This talks to PostHog's public API directly instead of adding its SDK: the SDK collects device
 * details, screens and app events by itself, and here nothing may be sent that isn't in events.ts.
 * Events wait in the encrypted database, so the app works offline and never waits for the network.
 */
const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com';

/** False in builds without a PostHog project: the question is then never shown. */
export const usageConfigured = Boolean(key);
export const USAGE_NOTICE_VERSION = 'usage-2026-12-12';

const BATCH = 50;
const KEEP = 200;
const DELAY_MS = 15_000;

const serial = createSerialQueue();
let timer: ReturnType<typeof setTimeout> | null = null;
let watching = false;

const on = () => usageConfigured && useSettings.getState().usageStats && !!useSettings.getState().usageId;

/** Notes an event if the parent agreed. Never throws and never blocks the screen. */
export function track<E extends UsageEvent>(event: E, ...[props]: UsageEvents[E] extends null ? [] : [UsageEvents[E]]): void {
  if (!on()) return;
  const clean = allowedProps(event, (props ?? null) as Record<string, unknown> | null);
  if (!clean) return;
  void serial(async () => {
    if (!on()) return;
    const { db } = getDatabase();
    await db.runAsync('INSERT INTO usage_event (name, props_json, at) VALUES (?, ?, ?)', [event, JSON.stringify(clean), new Date().toISOString()]);
    await db.runAsync('DELETE FROM usage_event WHERE id <= (SELECT MAX(id) FROM usage_event) - ?', [KEEP]);
    timer ??= setTimeout(() => void flushUsage(), DELAY_MS);
  }).catch(() => undefined);
}

/** Sends what is waiting. Keeps it for later when there is no connection. */
export function flushUsage(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = null;
  return serial(async () => {
    // Nothing leaves a development build: test taps would mix with real numbers.
    if (!on() || (__DEV__ && process.env.NODE_ENV !== 'test')) return;
    const { db } = getDatabase();
    for (;;) {
      const rows = await db.getAllAsync<{ id: number; name: string; props_json: string; at: string }>(
        'SELECT id, name, props_json, at FROM usage_event ORDER BY id LIMIT ?',
        [BATCH]
      );
      if (!rows.length) return;
      const response = await fetch(`${host}/batch/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          buildBatch(rows, {
            key: key!,
            installId: useSettings.getState().usageId!,
            version: Constants.expoConfig?.version ?? '',
            platform: Platform.OS,
          })
        ),
      });
      // A refused batch would be refused again; only "busy" and server trouble are worth another try.
      if (!response.ok && (response.status >= 500 || response.status === 429 || response.status === 408)) return;
      await db.runAsync('DELETE FROM usage_event WHERE id <= ?', [rows[rows.length - 1].id]);
      if (rows.length < BATCH) return;
    }
  }).catch(() => undefined);
}

/** Turning on starts with a fresh random id. Turning off forgets the id and everything not sent yet. */
export async function setUsageStats(enabled: boolean): Promise<void> {
  const settings = useSettings.getState();
  if (enabled === settings.usageStats) return;
  if (enabled) {
    await grantOptionalConsent(USAGE_NOTICE_VERSION);
    await settings.set('usageId', randomUUID());
    await settings.set('usageStats', true);
    return;
  }
  await settings.set('usageStats', false);
  await settings.set('usageId', null);
  await withdrawOptionalConsent(USAGE_NOTICE_VERSION);
  await serial(() => getDatabase().db.runAsync('DELETE FROM usage_event'));
}

/** Counts an opening of the app, and sends what is waiting when it goes to the background. */
export function watchUsage() {
  track('app_opened');
  if (watching || !usageConfigured) return;
  watching = true;
  let hiddenAt = 0;
  AppState.addEventListener('change', (s) => {
    if (s === 'background') {
      hiddenAt = Date.now();
      void flushUsage();
    } else if (s === 'active' && hiddenAt && Date.now() - hiddenAt > 30 * 60_000) {
      hiddenAt = 0;
      track('app_opened');
    }
  });
}
