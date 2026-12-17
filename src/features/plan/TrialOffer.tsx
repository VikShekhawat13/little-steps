import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { useSettings } from '@/features/settings/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { TRIAL_PLAN_DAYS } from './plan';

/**
 * On the screens where a new family signs up: a new account comes with 30 days of Family.
 * Showing it marks this sign-up as one that starts the trial (see startTrialIfNew).
 */
export function TrialOffer() {
  const { c } = useTheme();
  useEffect(() => {
    void useSettings.getState().set('trialOnSignUp', true);
  }, []);
  return (
    <Card tone="accent" style={styles.card}>
      <View style={styles.row}>
        <Ionicons name="gift" size={22} color={c.accent} />
        <Text variant="bodyStrong" style={styles.flex}>
          {TRIAL_PLAN_DAYS} days of Family, free
        </Text>
      </View>
      <Text variant="small">
        A new account comes with everything in the Family plan for {TRIAL_PLAN_DAYS} days. No card and no commitment: afterwards you simply carry on with Free, and
        nothing you wrote goes away.
      </Text>
    </Card>
  );
}

/** On screens where someone joins a family or follows one: their account doesn't start a trial. */
export function useNoTrialOnSignUp() {
  useEffect(() => {
    void useSettings.getState().set('trialOnSignUp', false);
  }, []);
}

const styles = StyleSheet.create({
  card: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
});
