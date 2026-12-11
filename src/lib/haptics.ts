import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const safe = (p: Promise<void>) => p.catch(() => undefined);

/** Small, consistent haptic vocabulary for the whole app. */
export const haptic = {
  tap: () => (Platform.OS === 'web' ? undefined : safe(Haptics.selectionAsync())),
  press: () => (Platform.OS === 'web' ? undefined : safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light))),
  strong: () => (Platform.OS === 'web' ? undefined : safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium))),
  success: () =>
    Platform.OS === 'web' ? undefined : safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () =>
    Platform.OS === 'web' ? undefined : safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
