import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

import { showToast } from '@/components/ui/Toast';
import { CONTACT_EMAIL } from '@/features/privacy/notice';

/** Opens the phone's email app. Only the app version and platform are filled in. */
export function emailUs() {
  const subject = `Little Steps ${Constants.expoConfig?.version ?? ''} (${Platform.OS})`;
  Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`).catch(() => showToast(CONTACT_EMAIL, 'mail'));
}

export function openPage(url: string) {
  Linking.openURL(url).catch(() => showToast(url, 'globe'));
}
