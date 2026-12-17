import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Screen, showToast, Text } from '@/components/ui';
import { stageOf, useHousehold } from '@/features/household/repo';
import { canBuy, manageFamily } from '@/features/plan/billing';
import { BuyFamily } from '@/features/plan/BuyFamily';
import { FREE_NAMES, TRIAL_PLAN_DAYS } from '@/features/plan/plan';
import { refreshPlan, startPlanTrial, usePlan } from '@/features/plan/store';
import { confirm } from '@/lib/confirm';
import { toISODate, formatDate } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Point = { icon: keyof typeof Ionicons.glyphMap; text: string };

const FREE: Point[] = [
  { icon: 'create', text: 'Everything you note down, and reading all of it' },
  { icon: 'people', text: 'Both parents, and the encrypted backup' },
  { icon: 'timer', text: 'Contraction timer, Ready for the day and help numbers' },
  { icon: 'notifications', text: 'Reminders, export and delete' },
];

const FAMILY: Point[] = [
  { icon: 'people-circle', text: 'Family circle: grandparents and family follow along on their phones, and send love' },
  { icon: 'heart', text: `As many baby names as you like. Without the plan it is ${FREE_NAMES} for each parent` },
  { icon: 'stats-chart', text: 'All weeks and months side by side, and trends' },
  { icon: 'color-palette', text: 'The Little Jungle theme' },
  { icon: 'sparkles', text: 'A second style for the kick counter, contractions, baby’s day and mood journal' },
];

/** Which plan the family has, what it opens, and the 30 days to try it. */
export default function PlanScreen() {
  const plan = usePlan();
  const status = useSync((s) => s.status);
  const expecting = stageOf(useHousehold().data) === 'pregnant';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signedIn = status === 'on' || status === 'signed_in';

  useEffect(() => {
    if (signedIn) void refreshPlan(true);
  }, [signedIn]);

  const start = async () => {
    const ok = await confirm({
      title: `Start your ${TRIAL_PLAN_DAYS} days now?`,
      message: `They run once for your family.${expecting ? ' You can also keep them for when baby is here.' : ''} Nothing to pay, and nothing is deleted afterwards.`,
      confirmLabel: 'Start now',
      cancelLabel: expecting ? 'Keep them for later' : 'Not now',
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await startPlanTrial();
      haptic.success();
      showToast('Everything is open. Enjoy!', 'sparkles');
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen noTopInset>
      {plan.source === 'paid' ? (
        <Status
          icon="heart-circle"
          title="You have the Family plan"
          body={
            !plan.paidByMe
              ? `Your partner bought it, for your whole family. It runs until ${lastDay(plan.until)}.`
              : plan.renews
                ? `Thank you! It renews on ${lastDay(plan.until)}. Change or cancel it any time in Google Play.`
                : `It runs until ${lastDay(plan.until)} and won’t renew. Nothing you saved goes away afterwards.`
          }
        />
      ) : plan.family ? (
        <Status
          icon={plan.source === 'gift' ? 'gift' : 'sparkles'}
          title={plan.source === 'gift' ? 'Family plan, a gift' : 'Trying the Family plan'}
          body={
            plan.source === 'gift'
              ? `With love from Little Steps.${plan.until ? ` It is yours until ${lastDay(plan.until)}.` : ''} It covers your whole family, and there is nothing to pay.`
              : `Until ${lastDay(plan.until)}. Afterwards you carry on with the free plan, and nothing is deleted.`
          }
        />
      ) : plan.limited ? (
        <Status icon="leaf" title="You have the free plan" body="It stays free. The Family plan adds a few extras." />
      ) : (
        <Status icon="leaf" title="Everything is open" body="All of Little Steps is free at the moment. If that changes, we’ll tell you in the app first." />
      )}

      <Points title={plan.limited || plan.family ? 'In the Family plan' : 'Planned for the Family plan'} points={FAMILY} tone="primary" />

      {plan.paidByMe ? <Button label="Manage in Google Play" icon="logo-google-playstore" variant="secondary" onPress={() => void manageFamily().catch(() => undefined)} /> : null}

      {plan.limited && canBuy && signedIn && plan.source !== 'paid' && !(plan.source === 'gift' && !plan.until) ? (
        <BuyFamily inTrial={plan.source === 'trial'} />
      ) : null}

      {plan.limited && !plan.family ? (
        !signedIn ? (
          <Button label="Sign in to try it" icon="person-circle" onPress={() => router.push('/settings/account')} />
        ) : plan.trialAvailable ? (
          <>
            <Button label={`Try it for ${TRIAL_PLAN_DAYS} days`} icon="sparkles" loading={busy} onPress={() => void start()} />
            <Text variant="small" tone="muted" align="center">
              No card needed. You choose when the days start{expecting ? ', for example when baby is here' : ''}.
            </Text>
          </>
        ) : canBuy ? null : (
          <Text variant="small" tone="muted" align="center">
            The Family plan can’t be bought yet.
          </Text>
        )
      ) : null}
      {error ? <Text tone="danger">{error}</Text> : null}

      <Points title="Always free" points={FREE} tone="accent" />
      <Text variant="small" tone="muted">
        If a plan ends, nothing you saved is deleted or locked.
      </Text>
    </Screen>
  );
}

/** A plan that ends at midnight was last open the day before. */
const lastDay = (until: string | null) => (until ? formatDate(toISODate(new Date(Date.parse(until) - 1))) : '');

function Status({ icon, title, body }: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }) {
  const { c } = useTheme();
  return (
    <Card tone="accent" style={styles.row}>
      <Ionicons name={icon} size={28} color={c.accent} />
      <View style={styles.flex}>
        <Text variant="heading">{title}</Text>
        <Text>{body}</Text>
      </View>
    </Card>
  );
}

function Points({ title, points, tone }: { title: string; points: Point[]; tone: 'primary' | 'accent' }) {
  const { c } = useTheme();
  return (
    <Card style={styles.points}>
      <Text variant="heading">{title}</Text>
      {points.map((p) => (
        <View key={p.icon} style={styles.row}>
          <Ionicons name={p.icon} size={20} color={c[tone]} />
          <Text style={styles.flex}>{p.text}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  points: { gap: space.md },
  flex: { flex: 1, gap: 2 },
});
