import { Stack } from 'expo-router';

import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function SettingsLayout() {
  const { c } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.primary,
        headerTitleStyle: { fontFamily: fonts.heavy, color: c.text },
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Profile' }} />
      <Stack.Screen name="picture" options={{ title: 'Your picture' }} />
      <Stack.Screen name="look" options={{ title: 'Themes & screen styles' }} />
      <Stack.Screen name="partner" options={{ title: 'Partner' }} />
      <Stack.Screen name="family" options={{ title: 'Family & due date' }} />
      <Stack.Screen name="role" options={{ title: 'Who are you?' }} />
      <Stack.Screen name="account" options={{ title: 'Your account' }} />
      <Stack.Screen name="plan" options={{ title: 'Your plan' }} />
      <Stack.Screen name="privacy" options={{ title: 'Privacy & consent' }} />
      <Stack.Screen name="sync" options={{ title: 'Backup & recovery code' }} />
      <Stack.Screen name="invite" options={{ title: 'Invite partner' }} />
      <Stack.Screen name="join" options={{ title: 'Join partner’s family' }} />
      <Stack.Screen name="suggest" options={{ title: 'Suggest an idea' }} />
      <Stack.Screen name="circle" options={{ title: 'Family circle' }} />
      <Stack.Screen name="circle-qr" options={{ title: 'Invite family' }} />
      <Stack.Screen name="blessings" options={{ title: 'Love from family' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
    </Stack>
  );
}
