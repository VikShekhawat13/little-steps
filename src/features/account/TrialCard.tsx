import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { useAccount } from './useAccount';

/** A heads-up on Today for the last two days without an account, so the sign-in screen never comes as a surprise. */
export function TrialCard() {
  const { c } = useTheme();
  const account = useAccount();
  if (account.phase !== 'trial' || account.daysLeft > 2) return null;
  return (
    <Card tone="secondary" style={styles.row} onPress={() => router.push('/settings/account')} accessibilityLabel="Create your free account">
      <Ionicons name="person-circle" size={30} color={c.secondary} />
      <View style={styles.flex}>
        <Text variant="bodyStrong">Create your free account</Text>
        <Text variant="small" tone="muted">
          {account.daysLeft === 1 ? 'From tomorrow' : 'In 2 days'} the app asks you to sign in with your email. Nothing you saved is lost.
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  flex: { flex: 1 },
});
