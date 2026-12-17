import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { afterSignInRoute } from '@/features/app/onboardingPath';
import { useSettings } from '@/features/settings/store';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Opened by the sign-in link in the email. Finishes sign-in, then returns to where it was started. */
export default function AuthCallback() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const completeLink = useSync((s) => s.completeLink);
  const onboarded = useBoot((s) => s.hasConsent && s.hasHousehold);
  const following = useBoot((s) => s.hasConsent && s.hasCircle);
  const [error, setError] = useState<string | null>(params.error_description ? String(params.error_description) : null);
  const started = useRef(false);

  const path = useSettings((s) => s.onboardingPath);
  const back = () => router.replace(afterSignInRoute(onboarded, path, following));

  useEffect(() => {
    if (started.current || !params.code) return;
    started.current = true;
    completeLink(String(params.code))
      .then(() => router.replace(afterSignInRoute(onboarded, path, following)))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [params.code, completeLink, onboarded, path, following]);

  return (
    <Screen>
      <View style={styles.center}>
        {error || !params.code ? (
          <>
            <Text variant="title" align="center">
              Couldn’t sign you in
            </Text>
            <Text tone="muted" align="center">
              {`${(error ?? 'This link is incomplete').replace(/[.!]?\s*$/, '.')} Ask for a new link and open it on this phone.`}
            </Text>
            <Button label="Back" icon="arrow-back" onPress={back} />
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={c.primary} />
            <Text tone="muted" align="center">
              Signing you in…
            </Text>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: space.lg, paddingTop: space.xl * 3 },
});
