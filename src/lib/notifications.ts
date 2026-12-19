import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { CATEGORIES, GROUP_OF, GROUPS, categoryFor, type CategoryId, type GroupId, type NoteKind } from '@/features/notify/kinds';
import { useSettings } from '@/features/settings/store';

import { addDays, parseISODate, today } from './dates';

/** The channel of 0.15.0 and before. Replaced by one channel for each group. */
const OLD_CHANNEL = 'reminders';
const channelOf = (group: GroupId) => `group_${group}`;

/** One Android channel for each group, so each can be turned off in the phone's settings too. Private on the lock screen. */
export async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const g of GROUPS) {
    await Notifications.setNotificationChannelAsync(channelOf(g.id), {
      name: g.name,
      description: g.about,
      // eslint-disable-next-line import/namespace -- exported via `export *`; the lint resolver misses it
      importance: g.id === 'baby' || g.id === 'visits' ? Notifications.AndroidImportance.HIGH : Notifications.AndroidImportance.DEFAULT,
      // eslint-disable-next-line import/namespace -- as above
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      lightColor: '#E0607E',
    });
  }
  await Notifications.deleteNotificationChannelAsync(OLD_CHANNEL).catch(() => undefined);
}

/** The buttons. Registered at every start: they cost nothing and survive updates of the words. */
export async function registerCategories(): Promise<void> {
  if (Platform.OS === 'web') return;
  for (const [id, buttons] of Object.entries(CATEGORIES)) {
    await Notifications.setNotificationCategoryAsync(
      id,
      buttons.map((b) => ({
        identifier: b.id,
        buttonTitle: b.title,
        // Every button does its work without opening the app. A tap on the notification itself opens it.
        options: { opensAppToForeground: false },
        ...('text' in b && b.text ? { textInput: { placeholder: b.text, submitButtonTitle: 'Save' } } : {}),
      }))
    );
  }
}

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
  await ensureChannels();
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
  if (useSettings.getState().notifyOff.includes('visits')) return;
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
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: channelOf('visits') },
    });
  }
}

/** `url` is the screen a tap opens; `category` the buttons; `data` what they act on. */
export type LocalReminder = { at: Date; title: string; body: string; url?: string; category?: CategoryId; data?: Record<string, unknown> };

/** Schedules one notification. With app lock on it has no buttons. */
export async function scheduleNote(kind: NoteKind, r: LocalReminder, group: GroupId = GROUP_OF[kind]): Promise<void> {
  if (Platform.OS === 'web') return;
  const category = categoryFor(r.category, useSettings.getState().appLock);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: r.title,
      body: r.body,
      data: { ...r.data, kind, group, url: r.url ?? null, category: r.category ?? null },
      ...(category ? { categoryIdentifier: category } : {}),
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: channelOf(group) },
  });
}

/** Swaps all notifications of one kind for a new set. A group turned off in Profile → Notifications sends nothing. */
export async function replaceReminders(kind: NoteKind, reminders: LocalReminder[]): Promise<void> {
  if (Platform.OS === 'web') return;
  await cancelByKind(kind);
  if (useSettings.getState().notifyOff.includes(GROUP_OF[kind])) return;
  for (const r of reminders) await scheduleNote(kind, r);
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
