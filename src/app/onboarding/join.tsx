import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Screen, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { useSettings } from '@/features/settings/store';
import { JoinFlow } from '@/features/sync/JoinFlow';
import { goBackOr } from '@/lib/nav';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { useNoTrialOnSignUp } from '@/features/plan/TrialOffer';

/** Joining a partner's family (or your own, on a new phone). Sign in, then scan or type the code. */
export default function JoinPartnerStep() {
  // Joining or following a family: this account doesn't start a trial of its own.
  useNoTrialOnSignUp();
  const { c } = useTheme();
  const refreshGate = useBoot((s) => s.refreshGate);
  const restore = useSettings((s) => s.onboardingPath) === 'restore';
  const signedIn = useSync((s) => s.status) !== 'signed_out';

  // Setup isn't finished yet: this parent still answers "About you" on the last step.
  const finishJoin = async () => {
    await useSettings.getState().set('aboutPending', true);
    await refreshGate();
    router.replace('/onboarding/finish');
  };
  return (
    <Screen>
      <View style={styles.head}>
        <Text variant="title">{restore ? 'Bring your family back' : 'Join your partner'}</Text>
        <Text tone="muted">
          {restore
            ? 'Sign in with the email you used before, then type the recovery code you wrote down.'
            : 'Two steps: sign in with your email, then scan the code on your partner’s phone. You’ll see the same family, and share their plan.'}
        </Text>
      </View>
      {restore || signedIn ? null : (
        <Card tone="secondary" style={styles.row}>
          <Ionicons name="phone-portrait" size={22} color={c.secondary} />
          <Text variant="small" style={styles.flex}>
            Ask your partner to tap the picture at the top left, then <Text variant="small" style={styles.strong}>Partner → Invite partner</Text>. The code works once, until tomorrow.
          </Text>
        </Card>
      )}
      <JoinFlow replacesData={false} initialMode={restore ? 'code' : 'qr'} onJoined={() => void finishJoin()} />
      <Text variant="small" tone="primary" align="center" onPress={() => goBackOr('/onboarding/start')} accessibilityRole="link" style={styles.link}>
        {restore ? 'Go back' : 'Start a new family instead'}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  strong: { fontWeight: '700' },
  link: { paddingVertical: space.md },
});
