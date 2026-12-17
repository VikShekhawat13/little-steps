import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';

import { handleResponse } from './handle';

/**
 * Buttons on notifications, with the app in the background or closed (Android). Defined when the
 * bundle loads (see /index.ts), because Android may start the app only to run this.
 * With the app open, OpenFromNotification's listener handles them instead.
 */
export const NOTIFY_TASK = 'littlesteps-notification-action';

const done = new Map<string, number>();

/** The same press can reach both the task and the listener; act on it once. */
export function firstTime(r: Notifications.NotificationResponse): boolean {
  const key = `${r.notification.request.identifier}|${r.actionIdentifier}|${r.userText ?? ''}`;
  const now = Date.now();
  for (const [k, t] of done) if (now - t > 60_000) done.delete(k);
  if (done.has(key)) return false;
  done.set(key, now);
  return true;
}

/** A closed app gets the data of a scheduled notification as a JSON string. */
function asResponse(payload: unknown): Notifications.NotificationResponse | null {
  if (!payload || typeof payload !== 'object' || !('actionIdentifier' in payload)) return null;
  const r = payload as Notifications.NotificationResponse;
  const content = r.notification?.request?.content as (Notifications.NotificationContent & { dataString?: string }) | undefined;
  if (!content) return null;
  if (!content.data && content.dataString) {
    try {
      content.data = JSON.parse(content.dataString);
    } catch {
      content.data = {};
    }
  }
  return r;
}

if (Platform.OS === 'android') {
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(NOTIFY_TASK, async ({ data, error }) => {
    if (error) return;
    const r = asResponse(data);
    if (r && firstTime(r)) await handleResponse(r).catch((e) => console.warn('[notify] action failed', e));
  });
}

/** Called once the app runs. Registering again is harmless. */
export async function registerNotifyTask(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.registerTaskAsync(NOTIFY_TASK).catch((e) => console.warn('[notify] task not registered', e));
}

/** With the app open: the listener acts on the press. In the background the task does. */
export function listenForActions(): () => void {
  if (Platform.OS === 'web') return () => undefined;
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    if (r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    if (Platform.OS === 'android' && AppState.currentState !== 'active') return;
    if (firstTime(r)) void handleResponse(r).catch((e) => console.warn('[notify] action failed', e));
  });
  return () => sub.remove();
}
