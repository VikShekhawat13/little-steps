import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { addDays, parseISODate, today } from './dates';

export const REMINDER_CHANNEL = 'reminders';

export function configureNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/** Creates the Android channel, then asks for permission. Returns true if allowed. */
export async function requestReminderPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: 'Reminders',
      // eslint-disable-next-line import/namespace -- exported via `export *`; the lint resolver misses it
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#E0607E',
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return asked.granted;
}

/**
 * A gentle note each time a new pregnancy week starts (9 am), until the due date.
 * Replaces any previously scheduled week notes. Kind 'pregnancy-week' lets other
 * features keep their own reminders.
 */
export async function scheduleWeeklyNotes(dueDate: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await cancelByKind('pregnancy-week');
  const lmp = addDays(dueDate, -280);
  const now = Date.now();
  for (let week = 1; week <= 42; week++) {
    const start = addDays(lmp, week * 7);
    if (start < today()) continue;
    const at = parseISODate(start);
    at.setHours(9, 0, 0, 0);
    if (at.getTime() <= now) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: week <= 40 ? `Hello, week ${week} 💗` : `Week ${week}`,
        body: week <= 40 ? 'A new week begins. Open Little Steps to see what’s coming up.' : 'Keep going — open Little Steps for your checklists.',
        data: { kind: 'pregnancy-week' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: REMINDER_CHANNEL },
    });
  }
}

/** `url` is the screen a tap opens. */
export type LocalReminder = { at: Date; title: string; body: string; url?: string };

/** Swaps all notifications of one kind for a new set. */
export async function replaceReminders(kind: string, reminders: LocalReminder[]): Promise<void> {
  if (Platform.OS === 'web') return;
  await cancelByKind(kind);
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { kind, url: r.url ?? null } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: REMINDER_CHANNEL },
    });
  }
}

export async function cancelByKind(kind: string): Promise<void> {
  if (Platform.OS === 'web') return;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all
      .filter((n) => (n.content.data as { kind?: string } | undefined)?.kind === kind)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );
}

/** Android only: may reminders come at the exact minute? Without it they can arrive up to an hour late. */
export async function exactTimesAllowed(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return (await Notifications.getExactAlarmPermissionsAsync()).granted;
}
/** Opens the phone's own settings page for it. */
export async function requestExactTimes(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
}
