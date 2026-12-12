import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function KicksLayout() {
  const { c } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.primary,
        headerTitleStyle: { fontFamily: fonts.heavy, color: c.text },
        contentStyle: { backgroundColor: c.bg },
        animation: Platform.OS === 'web' ? 'none' : 'default',
      }}
    >
      <Stack.Screen
        name="session"
        options={{ headerShown: false, animation: Platform.OS === 'web' ? 'none' : 'slide_from_bottom' }}
      />
      <Stack.Screen name="[id]" options={{ title: 'Kick session' }} />
      <Stack.Screen
        name="log"
        options={{ title: 'Log a movement', presentation: Platform.OS === 'web' ? 'card' : 'modal' }}
      />
      <Stack.Screen name="past" options={{ title: 'Add a past session' }} />
      <Stack.Screen name="history" options={{ title: 'All movements' }} />
    </Stack>
  );
}
