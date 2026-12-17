/**
 * This phone's push address (an Expo push token), sent to the server so the partner's and the family circle's
 * news can reach it. Only when notifications are allowed and someone is signed in. See ./alerts.ts.
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { useSettings } from '@/features/settings/store';
import { useSync } from '@/sync/store';
import { syncConfigured } from '@/sync/supabase';

import { PUSH_GROUPS, sendPushToken } from './alerts';

const AGAIN = 7 * 86_400_000;

/** Which push groups are off on this phone. With reminders off, all of them. */
export function pushOff(remindersOn: boolean, notifyOff: string[]): string[] {
  return PUSH_GROUPS.filter((g) => !remindersOn || notifyOff.includes(g));
}

/** Sends the push address when it or the groups changed, or a week went by. Quiet when anything is missing. */
export async function registerPush(force = false): Promise<void> {
  if (Platform.OS !== 'android' || !syncConfigured) return;
  const status = useSync.getState().status;
  if (status !== 'on' && status !== 'signed_in') return;
  const s = useSettings.getState();
  const off = pushOff(s.remindersEnabled, s.notifyOff);
  const sent = s.pushSent;
  const same = sent && sent.off.join() === off.join() && Date.now() - Date.parse(sent.at) < AGAIN;
  if (same && !force) return;
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await sendPushToken(token, off);
  } catch {
    // No Firebase set up in this build, or offline. Next time.
  }
}

let listening = false;
/** The push address can change by itself; send the new one. */
export function listenForPushToken(): void {
  if (listening || Platform.OS !== 'android') return;
  listening = true;
  Notifications.addPushTokenListener(() => void registerPush(true));
  // Signing in: this account's alerts start coming to this phone.
  useSync.subscribe((now, before) => {
    if (now.status !== before.status) void registerPush(true);
  });
}
