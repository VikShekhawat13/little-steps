import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { useSettings } from '@/features/settings/store';
import { tokenFromCircleLink } from '@/crypto/codes';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/**
 * Opened by a family circle invite link (through the website's join page). Keeps the link, then goes on:
 * a relative's phone to "follow one more family", a new phone to setup with "I'm family" chosen.
 * On a parent's phone the invite isn't for them: it says so.
 */
export default function JoinCircleLink() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ c?: string }>();
  const hasHousehold = useBoot((s) => s.hasHousehold);
  const hasCircle = useBoot((s) => s.hasCircle);
  const hasConsent = useBoot((s) => s.hasConsent);
  const [forParent, setForParent] = useState(false);
  const text = typeof params.c === 'string' ? params.c : '';

  useEffect(() => {
    const t = setTimeout(() => {
      void (async () => {
        if (hasHousehold) return setForParent(true);
        const settings = useSettings.getState();
        if (tokenFromCircleLink(text)) await settings.set('circleInviteLink', text);
        if (hasConsent && hasCircle) return router.replace('/family/join');
        await settings.set('onboardingPath', 'circle');
        router.replace(hasConsent ? '/onboarding/circle' : '/onboarding');
      })();
    }, 0);
    return () => clearTimeout(t);
  }, [hasHousehold, hasCircle, hasConsent, text]);

  if (!forParent) return <View style={[styles.fill, { backgroundColor: c.bg }]} />;
  return (
    <Screen>
      <View style={styles.center}>
        <Ionicons name="people-circle" size={48} color={c.primary} />
        <Text variant="title" align="center">
          This invite is for family
        </Text>
        <Text tone="muted" align="center">
          It lets a grandparent, aunt, uncle or friend follow along on their own phone. This phone is already a parent’s, so there’s nothing to do here.
        </Text>
        <Button label="Back to Little Steps" icon="home" onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', gap: space.md, paddingVertical: space.xxl },
});
