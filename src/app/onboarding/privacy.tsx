import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, View } from 'react-native';

import { Checkbox } from '@/components/Checkbox';
import { StepDots } from '@/components/StepDots';
import { Button, Card, Screen, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { setUsageStats, usageConfigured } from '@/features/analytics/usage';
import { noticeChanges, noticeFull, noticeSummary } from '@/features/privacy/notice';
import { grantConsent } from '@/features/privacy/repo';
import { resumeRoute } from '@/features/app/onboardingPath';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { syncConfigured } from '@/sync/supabase';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function PrivacyStep() {
  const { c } = useTheme();
  const [agreed, setAgreed] = useState(false);
  const [share, setShare] = useState(useSettings.getState().usageStats);
  const [showFull, setShowFull] = useState(false);
  const [saving, setSaving] = useState(false);
  const refreshGate = useBoot((s) => s.refreshGate);
  /** Already using the app; the notice has changed since they agreed. */
  const returning = useBoot((s) => s.hasHousehold);

  const onContinue = async () => {
    setSaving(true);
    try {
      await grantConsent();
      if (usageConfigured) await setUsageStats(share);
      await refreshGate();
      haptic.success();
      if (!returning) router.push(resumeRoute(syncConfigured, useSettings.getState().onboardingPath)); // otherwise the app opens by itself
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      footer={
        <Button label="Agree and continue" icon="arrow-forward" disabled={!agreed} loading={saving} onPress={onContinue} />
      }
    >
      {returning ? null : <StepDots step={1} total={syncConfigured ? 4 : 3} />}
      <View style={styles.head}>
        <Text variant="title">{returning ? 'Our privacy notice has changed' : 'Your privacy comes first'}</Text>
        <Text tone="muted">
          {returning
            ? `${noticeChanges} Everything you saved is still here.`
            : 'Here’s how Little Steps looks after what you share. In short: it’s yours, and only yours.'}
        </Text>
      </View>

      <View style={styles.list}>
        {noticeSummary.map((p) => (
          <Card key={p.title} style={styles.point}>
            <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
              <Ionicons name={p.icon} size={20} color={c.accent} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{p.title}</Text>
              <Text variant="small" tone="muted">
                {p.body}
              </Text>
            </View>
          </Card>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showFull }}
        onPress={() => {
          haptic.tap();
          LayoutAnimation.easeInEaseOut();
          setShowFull((s) => !s);
        }}
        style={styles.toggle}
      >
        <Text variant="bodyStrong" tone="primary">
          {showFull ? 'Hide the full privacy notice' : 'Read the full privacy notice'}
        </Text>
        <Ionicons name={showFull ? 'chevron-up' : 'chevron-down'} size={18} color={c.primary} />
      </Pressable>

      {showFull ? (
        <Card style={styles.full}>
          {noticeFull.map((s) => (
            <View key={s.heading} style={styles.section}>
              <Text variant="bodyStrong">{s.heading}</Text>
              <Text variant="small" tone="muted">
                {s.body}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Checkbox
        checked={agreed}
        onChange={setAgreed}
        label="I agree that Little Steps may store the pregnancy and baby details I enter, on this phone, as described above."
      />
      {usageConfigured ? (
        <View style={styles.section}>
          <Checkbox checked={share} onChange={setShare} label="Optional: share anonymous usage statistics, to help improve the app." />
          <Text variant="small" tone="muted">
            Which screens and features you use, and roughly for how long. Never what you write or record, your name or your email. The app works the same without it.
          </Text>
        </View>
      ) : null}
      <Text variant="small" tone="muted">
        You can withdraw this at any time from Profile → Privacy & consent.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.sm },
  list: { gap: space.sm },
  point: { flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.md },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.sm },
  full: { gap: space.lg },
  section: { gap: space.xs },
});
