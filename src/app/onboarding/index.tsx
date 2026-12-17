import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { resumeRoute } from '@/features/app/onboardingPath';
import { useSettings } from '@/features/settings/store';
import FinishStep from './finish';
import PrivacyStep from './privacy';
import { syncConfigured } from '@/sync/supabase';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const highlights: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: 'footsteps', text: 'Count kicks and time contractions' },
  { icon: 'calendar', text: 'Doctor visits, vaccines and tests' },
  { icon: 'checkbox', text: 'Checklists for the big day and after' },
  { icon: 'lock-closed', text: 'Private, encrypted, works offline' },
];

export default function Welcome() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const hasConsent = useBoot((s) => s.hasConsent);
  const hasHousehold = useBoot((s) => s.hasHousehold);
  const [rise] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(rise, { toValue: 1, useNativeDriver: true, friction: 7 }).start();
  }, [rise]);

  // Already set up, but the privacy notice changed: only ask to agree again. Shown right here: a <Redirect>
  // while the app is still choosing between onboarding and the tabs left a blank screen after updates.
  // Joined a partner's family but "About you" isn't answered yet (the app may have closed in between).
  if (hasHousehold && hasConsent) return <FinishStep />;
  if (hasHousehold) return <PrivacyStep />;
  if (hasConsent) return <Resume />;

  return (
    <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fill}>
      <View style={[styles.bubble, { width: 260, height: 260, top: -60, right: -80 }]} />
      <View style={[styles.bubble, { width: 140, height: 140, top: 220, left: -50 }]} />

      <Animated.View
        style={[
          styles.content,
          {
            paddingTop: insets.top + space.xxl * 2,
            opacity: rise,
            transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
          },
        ]}
      >
        <View style={[styles.logo, { backgroundColor: c.heroChip }]}>
          <Ionicons name="heart" size={44} color={c.onHero} />
        </View>
        <Text variant="display" tone="onHero">
          Little Steps
        </Text>
        <Text variant="heading" tone="onHero" style={styles.tagline}>
          Your calm, private companion for pregnancy and the first months with baby.
        </Text>

        <View style={styles.list}>
          {highlights.map((h) => (
            <View key={h.text} style={styles.item}>
              <View style={[styles.itemIcon, { backgroundColor: c.heroChip }]}>
                <Ionicons name={h.icon} size={18} color={c.onHero} />
              </View>
              <Text variant="bodyStrong" tone="onHero" style={styles.flex}>
                {h.text}
              </Text>
            </View>
          ))}
        </View>
      </Animated.View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.xl }]}>
        <Button
          label="Let’s get started"
          icon="arrow-forward"
          variant="hero"
          onPress={() => router.push('/onboarding/privacy')}
        />
        <Text variant="small" tone="onHero" align="center" style={styles.note}>
          {syncConfigured ? 'Takes about a minute. Joining your partner? Even less.' : 'Takes about a minute. No sign-up, no email.'}
        </Text>
      </View>
    </LinearGradient>
  );
}

/** Agreed already, but setup isn't finished: carry on where it stopped, once this screen is in place. */
function Resume() {
  const { c } = useTheme();
  useEffect(() => {
    const t = setTimeout(() => router.replace(resumeRoute(syncConfigured, useSettings.getState().onboardingPath)), 0);
    return () => clearTimeout(t);
  }, []);
  return <View style={[styles.fill, { backgroundColor: c.bg }]} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  bubble: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' },
  content: { flex: 1, paddingHorizontal: space.xl, gap: space.md },
  logo: {
    width: 80,
    height: 80,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  tagline: { opacity: 0.95 },
  list: { marginTop: space.xl, gap: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { paddingHorizontal: space.xl, gap: space.md },
  note: { opacity: 0.85 },
});
