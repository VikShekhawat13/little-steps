import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { AppState, Platform } from 'react-native';

import { getDatabase } from '@/db/client';
import { getOptionalConsent, grantOptionalConsent, withdrawOptionalConsent } from '@/features/privacy/repo';
import { useSettings } from '@/features/settings/store';
import { createSerialQueue } from '@/lib/serial';
import { allowedProps, buildBatch, commonProps, countBand, screenName, timeBand, type CommonProps, type ScreenName, type UsageEvent, type UsageEvents } from './events';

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
export const USAGE_NOTICE_VERSION = 'usage-2026-12-16';
/** Earlier wordings. Someone who agreed only to one of these is asked again. */
const OLD_USAGE_NOTICES = ['usage-2026-12-12'];

const BATCH = 50;
const KEEP = 200;
const DELAY_MS = 15_000;

const serial = createSerialQueue();
let timer: ReturnType<typeof setTimeout> | null = null;
let watching = false;

const on = () => usageConfigured && useSettings.getState().usageStats && !!useSettings.getState().usageId;

/** Account and plan, from the account code (set by ./common, which keeps this file free of the sync code). */
let common: () => CommonProps = () => ({ account: 'none', plan: 'free' });
export function setCommonProps(fn: () => CommonProps) {
  common = fn;
}

/** Notes an event if the parent agreed. Never throws and never blocks the screen. */
export function track<E extends UsageEvent>(event: E, ...[props]: UsageEvents[E] extends null ? [] : [UsageEvents[E]]): void {
  if (!on()) return;
  const own = allowedProps(event, (props ?? null) as Record<string, unknown> | null);
  if (!own) return;
  let shared: Record<string, string | boolean> = {};
  try {
    shared = commonProps(common());
  } catch {
    // Not knowing the account is no reason to lose the event.
  }
  const clean = { ...shared, ...own };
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
  for (const v of OLD_USAGE_NOTICES) await withdrawOptionalConsent(v);
  await serial(() => getDatabase().db.runAsync('DELETE FROM usage_event'));
}

/** The wording changed: whoever agreed only to an earlier one is turned off, and asked again on Today. */
export async function checkUsageConsent(): Promise<void> {
  if (!useSettings.getState().usageStats) return;
  if (!(await getOptionalConsent(USAGE_NOTICE_VERSION))) await setUsageStats(false);
}

// Which screen is open, since when, and how many were seen in this visit to the app.
let current: { screen: ScreenName; since: number } | null = null;
let last: ScreenName | null = null;
let sessionStart = Date.now();
let screensSeen = 0;

/** Called with each new path. Notes how long the last screen was open, then the new one. */
export function noteScreen(path: string): void {
  const screen = screenName(path);
  if (current?.screen === screen) return;
  leaveScreen();
  current = { screen, since: Date.now() };
  last = screen;
  screensSeen += 1;
  track('screen_viewed', { screen });
}

function leaveScreen() {
  if (!current) return;
  track('screen_left', { screen: current.screen, time: timeBand(Date.now() - current.since) });
  current = null;
}

function endSession() {
  leaveScreen();
  if (screensSeen > 0) track('session_ended', { time: timeBand(Date.now() - sessionStart), screens: countBand(screensSeen) });
  screensSeen = 0;
}

/** Counts an opening of the app, notes visits and screens, and sends what is waiting when it goes to the background. */
export function watchUsage() {
  track('app_opened');
  sessionStart = Date.now();
  if (watching || !usageConfigured) return;
  watching = true;
  let hiddenAt = 0;
  AppState.addEventListener('change', (s) => {
    if (s === 'background') {
      hiddenAt = Date.now();
      endSession();
      void flushUsage();
    } else if (s === 'active' && hiddenAt) {
      if (Date.now() - hiddenAt > 30 * 60_000) track('app_opened');
      hiddenAt = 0;
      sessionStart = Date.now();
      // The screen that was open is open again.
      if (last) {
        current = { screen: last, since: Date.now() };
        screensSeen = 1;
        track('screen_viewed', { screen: last });
      }
    }
  });
}
