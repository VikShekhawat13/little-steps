import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Screen, Text } from '@/components/ui';
import { track } from '@/features/analytics/usage';
import { nextStepRoute, type OnboardingPath } from '@/features/app/onboardingPath';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { syncConfigured } from '@/sync/supabase';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/**
 * The fork after the privacy notice. The first parent starts the family (and may try it before signing up);
 * the second joins it, which needs an account but no trial and no family questions: the family has the answers.
 */
export default function StartStep() {
  const { c } = useTheme();
  const set = useSettings((s) => s.set);

  const go = async (path: OnboardingPath) => {
    haptic.tap();
    await set('onboardingPath', path);
    track('onboarding_path', { path });
    router.push(nextStepRoute(path, syncConfigured));
  };

  const options: { path: OnboardingPath; icon: keyof typeof Ionicons.glyphMap; title: string; body: string }[] = [
    {
      path: 'new',
      icon: 'sparkles',
      title: 'Start our family here',
      body: 'You’re the first of you two. Sign up or try it first, then a few questions.',
    },
    {
      path: 'join',
      icon: 'people',
      title: 'Join my partner',
      body: 'Your partner already uses Little Steps. You’ll share everything, and their plan.',
    },
    {
      path: 'circle',
      icon: 'people-circle',
      title: 'I’m family',
      body: 'A grandparent, aunt, uncle or friend. Follow along with the parents, read-only.',
    },
  ];

  return (
    <Screen>
      <View style={styles.head}>
        <Text variant="title">Starting fresh, or joining?</Text>
        <Text tone="muted">Both parents can use Little Steps, each on their own phone, with the same family.</Text>
      </View>
      {options.filter((o) => syncConfigured || o.path !== 'circle').map((o) => (
        <Card key={o.path} onPress={() => void go(o.path)} style={styles.option} accessibilityLabel={`${o.title}. ${o.body}`}>
          <View style={[styles.icon, { backgroundColor: o.path === 'new' ? c.primarySoft : o.path === 'circle' ? c.accentSoft : c.secondarySoft }]}>
            <Ionicons name={o.icon} size={26} color={o.path === 'new' ? c.primary : o.path === 'circle' ? c.accent : c.secondary} />
          </View>
          <View style={styles.flex}>
            <Text variant="heading">{o.title}</Text>
            <Text variant="small" tone="muted">
              {o.body}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
        </Card>
      ))}
      <Text variant="small" tone="primary" align="center" onPress={() => void go('restore')} accessibilityRole="link" style={styles.link}>
        Moving to a new phone? Use your recovery code
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 104 },
  icon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  link: { paddingVertical: space.md },
});
