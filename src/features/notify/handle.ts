import * as Notifications from 'expo-notifications';

import { getDatabase, openDatabase } from '@/db/client';
import { addQuestion, addVisitNote } from '@/features/appointments/repo';
import { createFirst } from '@/features/baby/firsts';
import { giveAgain, lastFeeds, logNow, stopTimer } from '@/features/baby/repo';
import { addEntry } from '@/features/journal/repo';
import { saveLetter } from '@/features/letters/repo';
import { refreshReminders } from '@/features/reminders/reminders';
import { setScheduleStatus } from '@/features/schedules/repo';
import { useSettings } from '@/features/settings/store';
import { addDays, today } from '@/lib/dates';
import { scheduleNote } from '@/lib/notifications';

import { cleanText, type ActionId, type CategoryId, type GroupId, type NoteKind } from './kinds';
import { diaryAnswered } from './refresh';

type NoteData = {
  kind?: NoteKind;
  group?: GroupId;
  url?: string | null;
  category?: CategoryId | null;
  visitId?: string;
  ids?: string[];
  logId?: string;
  childId?: string;
  feed?: boolean;
  /** On a snoozed note: the kind it came from. */
  from?: NoteKind;
};

/** A button can be pressed while the app is closed: then nothing is open yet. */
async function ready(): Promise<void> {
  try {
    getDatabase();
  } catch {
    await openDatabase();
    await useSettings.getState().load();
  }
}

/** The same notification again later, with the same buttons. */
async function again(content: Notifications.NotificationContent, data: NoteData, at: Date) {
  await scheduleNote(
    'snooze',
    { at, title: content.title ?? '', body: content.body ?? '', url: data.url ?? undefined, category: data.category ?? undefined, data: { ...data, from: data.from ?? data.kind } },
    data.group ?? 'app'
  );
}

/** "Log feed now": a feed for every baby whose reminder this was, given the same way as last time. */
async function logFeeds(sentAt: number) {
  const minutes = useSettings.getState().feedReminderMin ?? 0;
  const feeds = await lastFeeds();
  // Twins fed together share one reminder (see planSetReminders), so match within a quarter of an hour.
  const mine = feeds.filter((f) => Math.abs(Date.parse(f.at) + minutes * 60_000 - sentAt) < 20 * 60_000);
  for (const f of mine.length ? mine : feeds.slice(0, 1)) await logNow(f.child_id, 'feed', f.method ?? 'bottle');
}

/** "Given": the dose is logged, and the reminder moves on to the new entry. Also used on Today. */
export async function given(logId: string) {
  const s = useSettings.getState();
  const hours = s.medicineReminders[logId];
  const id = await giveAgain(logId);
  if (!id || hours == null) return;
  const next = { ...s.medicineReminders, [id]: hours };
  delete next[logId];
  await s.set('medicineReminders', next);
}

/** Does what a notification button asks. Returns false when there was nothing to do. */
export async function act(action: ActionId, data: NoteData, text: string, sentAt: number, content: Notifications.NotificationContent): Promise<boolean> {
  const kind = data.from ?? data.kind;
  switch (action) {
    case 'question':
      if (!text || !data.visitId) return false;
      await addQuestion(data.visitId, text);
      return true;
    case 'note':
      if (!text || !data.visitId) return false;
      await addVisitNote(data.visitId, text);
      return true;
    case 'done':
      for (const id of data.ids ?? []) await setScheduleStatus(id, 'done', today());
      return true;
    case 'tomorrow': {
      const at = new Date(`${addDays(today(), 1)}T09:00:00`);
      await again(content, data, at);
      return true;
    }
    case 'snooze30':
    case 'snooze15':
      await again(content, data, new Date(Date.now() + (action === 'snooze30' ? 30 : 15) * 60_000));
      return true;
    case 'feed':
      await logFeeds(sentAt);
      return true;
    case 'given':
      if (!data.logId) return false;
      await given(data.logId);
      return true;
    case 'woke':
      if (!data.logId) return false;
      await stopTimer(data.logId);
      return true;
    case 'write':
      if (!text) return false;
      if (kind === 'letter') await saveLetter(null, text, false);
      else {
        await addEntry(null, text);
        await diaryAnswered();
      }
      return true;
    case 'first':
      if (!text || !data.childId) return false;
      await createFirst({ child_id: data.childId, title: text, template_ref: null, happened_on: today(), note: null });
      return true;
    case 'later':
    case 'nothing':
    case 'sleeping':
      // An answer all the same: the diary isn't being left alone.
      if (kind === 'diary') await diaryAnswered();
      return true;
  }
}

/** A button on one of our notifications was pressed, with the app open or closed. */
export async function handleResponse(response: Notifications.NotificationResponse): Promise<void> {
  if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) return;
  const { request, date } = response.notification;
  const data = (request.content.data ?? {}) as NoteData;
  await ready();
  try {
    await act(response.actionIdentifier as ActionId, data, cleanText(response.userText), date, request.content);
  } finally {
    // On Android a button doesn't take the notification away by itself.
    await Notifications.dismissNotificationAsync(request.identifier).catch(() => undefined);
    await refreshReminders().catch(() => undefined);
  }
}
