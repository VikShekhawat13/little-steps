import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { useTheme } from '@/theme/useTheme';

export default function OnboardingLayout() {
  const { c } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: Platform.OS === 'web' ? 'none' : 'slide_from_right',
        contentStyle: { backgroundColor: c.bg },
      }}
    />
  );
}
