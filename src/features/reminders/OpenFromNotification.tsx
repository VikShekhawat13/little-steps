import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { diaryAnswered } from '@/features/notify/refresh';
import { listenForActions, registerNotifyTask } from '@/features/notify/task';
import { ensureChannels, registerCategories } from '@/lib/notifications';
import { listenForPushToken } from '@/features/notify/push';

import { detailsWelcome } from './babyReminders';
import { refreshReminders } from './reminders';

/** Opens the right screen when a notification was tapped, and acts on its buttons. Phones only. */
export function OpenFromNotification() {
  useEffect(() => {
    void (async () => {
      await ensureChannels();
      await registerCategories();
      await registerNotifyTask();
      listenForPushToken();
    })().catch((e) => console.warn('[notify] setup failed', e));
    return listenForActions();
  }, []);

  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response) return;
    // Buttons are handled by listenForActions or the background task.
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const { kind, url } = (response.notification.request.content.data ?? {}) as { kind?: string; url?: string | null };
    void Notifications.clearLastNotificationResponseAsync();
    if (url?.startsWith('/')) router.navigate(url as Href);
    // First count the note as delivered, then as welcome.
    if (kind === 'baby-details') void refreshReminders().then(detailsWelcome).then(refreshReminders);
    if (kind === 'diary') void diaryAnswered();
  }, [response]);
  return null;
}
