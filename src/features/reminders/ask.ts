import { Alert, Platform } from 'react-native';

import { showToast } from '@/components/ui';
import { requestReminderPermission } from '@/lib/notifications';

/** Asks the phone for permission, and says where to change it when the answer was no. */
export async function askForNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') {
    showToast('Notifications only work in the phone app', 'phone-portrait');
    // Lets the screens be tried in the browser preview.
    return __DEV__;
  }
  if (await requestReminderPermission()) return true;
  Alert.alert('Notifications are off', 'Allow notifications for Little Steps in your phone’s Settings → Apps to get reminders.');
  return false;
}
