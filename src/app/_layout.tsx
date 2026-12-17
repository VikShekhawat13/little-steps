import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CoachmarkProvider } from '@/components/coachmarks/Coachmarks';
import { ToastHost } from '@/components/ui';
import { noteScreen } from '@/features/analytics/usage';
import { useBoot } from '@/features/app/boot';
import { ErrorScreen } from '@/features/app/ErrorScreen';
import { LockGate } from '@/features/lock/LockGate';
import { useSettings } from '@/features/settings/store';
import { configureNotifications } from '@/lib/notifications';
import { useTheme } from '@/theme/useTheme';

void SplashScreen.preventAutoHideAsync();
configureNotifications();

/** Shown instead of a blank or closed app when a screen fails. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <SafeAreaProvider>
      <ErrorScreen title="Sorry, something went wrong" body="What you saved is still on this phone." detail={error.message} onRetry={() => void retry()} />
    </SafeAreaProvider>
  );
}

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
  // A phone that joined a family is set up once its parent answered "About you" (name, role, reminders).
  const aboutPending = useSettings((s) => s.aboutPending);
  const onboarded = useBoot((s) => s.hasConsent && s.hasHousehold) && !aboutPending;
  // A relative's phone (family circle): no family of its own, but it follows one. It only sees the family screen.
  const following = useBoot((s) => s.hasConsent && !s.hasHousehold && s.hasCircle);
  const path = usePathname();
  // Which screens are used, and for how long. Nothing is noted unless the parent agreed to usage statistics.
  useEffect(() => noteScreen(path), [path]);

  return (
    <CoachmarkProvider>
      <LockGate>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: Platform.OS === 'web' ? 'none' : 'fade_from_bottom' }}>
          <Stack.Screen name="auth-callback" />
          <Stack.Screen name="join-circle" />
          <Stack.Protected guard={!onboarded && !following}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
          <Stack.Protected guard={following}>
            <Stack.Screen name="family" />
          </Stack.Protected>
          <Stack.Protected guard={onboarded}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="kick" />
            <Stack.Screen name="care" />
            <Stack.Screen name="plans" options={{ presentation: 'transparentModal', animation: Platform.OS === 'web' ? 'none' : 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }} />
          </Stack.Protected>
        </Stack>
        <ToastHost />
      </LockGate>
    </CoachmarkProvider>
  );
}

function BootError() {
  const error = useBoot((s) => s.error);
  const boot = useBoot((s) => s.boot);
  return <ErrorScreen title="Your data couldn’t be opened" body="Nothing was deleted. Please try again." detail={error} onRetry={() => void boot()} />;
}
