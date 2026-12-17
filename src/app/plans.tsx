import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, showToast, Text } from '@/components/ui';
import { canBuy } from '@/features/plan/billing';
import { BuyFamily } from '@/features/plan/BuyFamily';
import { COMPARE, isReason, REASONS, TRIAL_LINE, type Cell } from '@/features/plan/compare';
import { startPlanTrial, usePlan } from '@/features/plan/store';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/**
 * Free next to Family, as a sheet over whatever the parent was doing. Opened from a limit they reached
 * (`?reason=names`), the Family card in More, Today, or once when a trial ends.
 */
export default function PlansSheet() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { reason: raw } = useLocalSearchParams<{ reason?: string }>();
  const reason = REASONS[isReason(raw) ? raw : 'explore'];
  const plan = usePlan();
  const status = useSync((s) => s.status);
  const signedIn = status === 'on' || status === 'signed_in';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const tryIt = async () => {
    setBusy(true);
    setError(null);
    try {
      await startPlanTrial();
      haptic.success();
      showToast('Everything is open. Enjoy!', 'sparkles');
      close();
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const bought = plan.source === 'paid' || (plan.source === 'gift' && !plan.until);

  return (
    <View style={styles.fill}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={close} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: c.bg, paddingBottom: insets.bottom + space.lg }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <Text variant="title">{reason.title}</Text>
          <Text tone="muted">{reason.body}</Text>

          <View style={[styles.table, { borderColor: c.cardBorder, backgroundColor: c.surface }]}>
            <View style={[styles.row, styles.headRow, { borderColor: c.border }]}>
              <View style={styles.labelCol} />
              <Text variant="bodyStrong" style={[styles.col, styles.familyHead]} align="center">
                Free
              </Text>
              <View style={[styles.col, styles.familyHead, { backgroundColor: c.primarySoft }]}>
                <Text variant="bodyStrong" align="center" style={{ color: c.primary }}>
                  Family
                </Text>
              </View>
            </View>
            {COMPARE.map((r, i) => (
              <View key={r.label} style={[styles.row, i < COMPARE.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
                <View style={[styles.labelCol, styles.labelRow]}>
                  <Ionicons name={r.icon as keyof typeof Ionicons.glyphMap} size={18} color={c.textMuted} />
                  <Text variant="small" style={styles.flex}>
                    {r.label}
                  </Text>
                </View>
                <CellView value={r.free} />
                <CellView value={r.family} family />
              </View>
            ))}
          </View>

          {plan.family && plan.source !== 'trial' ? (
            <Text tone="muted" align="center">
              {bought ? 'You have the Family plan. Thank you!' : 'You have the Family plan at the moment.'}
            </Text>
          ) : !signedIn ? (
            <>
              <Button label="Sign in to try Family" icon="person-circle" onPress={() => (close(), router.push('/settings/account'))} />
              <Text variant="small" tone="muted" align="center">
                {TRIAL_LINE}
              </Text>
            </>
          ) : plan.trialAvailable ? (
            <>
              <Button label="Try Family free for 30 days" icon="sparkles" loading={busy} onPress={() => void tryIt()} />
              <Text variant="small" tone="muted" align="center">
                No card, no commitment. Afterwards you carry on with Free, and nothing is deleted.
              </Text>
            </>
          ) : canBuy ? (
            <BuyFamily inTrial={plan.source === 'trial'} onBought={close} />
          ) : (
            <Text variant="small" tone="muted" align="center">
              The Family plan can’t be bought in this version yet.
            </Text>
          )}
          {error ? <Text tone="danger">{error}</Text> : null}

          <Button label="Not now" variant="ghost" onPress={close} />
        </ScrollView>
      </View>
    </View>
  );
}

function CellView({ value, family = false }: { value: Cell; family?: boolean }) {
  const { c } = useTheme();
  const tint = family ? c.primary : c.accent;
  return (
    <View style={[styles.col, styles.cell, family && { backgroundColor: c.primarySoft }]}>
      {value === true ? (
        <Ionicons name="checkmark-circle" size={22} color={tint} accessibilityLabel="Included" />
      ) : value === false ? (
        <Ionicons name="remove" size={20} color={c.textMuted} accessibilityLabel="Not included" />
      ) : (
        <Text variant="small" align="center" style={family ? { color: c.primary } : undefined}>
          {value}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingTop: space.sm },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: radius.pill, marginBottom: space.sm },
  body: { paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.sm },
  table: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  headRow: { borderBottomWidth: StyleSheet.hairlineWidth },
  labelCol: { flex: 1.6, paddingVertical: space.sm, paddingHorizontal: space.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  col: { flex: 1, justifyContent: 'center', paddingHorizontal: space.xs },
  familyHead: { paddingVertical: space.sm },
  cell: { alignItems: 'center', paddingVertical: space.sm },
  flex: { flex: 1 },
});
