import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CoachmarkProvider } from '@/components/coachmarks/Coachmarks';
import { Button, Text, ToastHost } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { LockGate } from '@/features/lock/LockGate';
import { configureNotifications } from '@/lib/notifications';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

void SplashScreen.preventAutoHideAsync();
configureNotifications();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  const status = useBoot((s) => s.status);
  const boot = useBoot((s) => s.boot);

  useEffect(() => {
    void boot();
  }, [boot]);

  const ready = fontsLoaded && status !== 'loading';
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      {status === 'error' ? <BootError /> : <App />}
    </SafeAreaProvider>
  );
}

function App() {
  const { c, scheme } = useTheme();
  const onboarded = useBoot((s) => s.hasConsent && s.hasHousehold);

  return (
    <CoachmarkProvider>
      <LockGate>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: Platform.OS === 'web' ? 'none' : 'fade_from_bottom' }}>
          <Stack.Screen name="auth-callback" />
          <Stack.Protected guard={!onboarded}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
          <Stack.Protected guard={onboarded}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="kick" />
            <Stack.Screen name="care" />
          </Stack.Protected>
        </Stack>
        <ToastHost />
      </LockGate>
    </CoachmarkProvider>
  );
}

function BootError() {
  const { c } = useTheme();
  const error = useBoot((s) => s.error);
  const boot = useBoot((s) => s.boot);
  return (
    <View style={[styles.error, { backgroundColor: c.bg }]}>
      <Text variant="title" align="center">
        Something went wrong opening your data
      </Text>
      <Text tone="muted" align="center">
        {error}
      </Text>
      <Button label="Try again" icon="refresh" onPress={() => void boot()} />
    </View>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg },
});
