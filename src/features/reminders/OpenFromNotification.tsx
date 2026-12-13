import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { detailsWelcome } from './babyReminders';
import { refreshReminders } from './reminders';

/** Opens the right screen when a notification was tapped. Phones only. */
export function OpenFromNotification() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response) return;
    const { kind, url } = (response.notification.request.content.data ?? {}) as { kind?: string; url?: string | null };
    Notifications.clearLastNotificationResponse();
    if (url?.startsWith('/')) router.navigate(url as Href);
    // First count the note as delivered, then as welcome.
    if (kind === 'baby-details') void refreshReminders().then(detailsWelcome).then(refreshReminders);
  }, [response]);
  return null;
}
