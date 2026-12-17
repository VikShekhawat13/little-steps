import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { StepDots } from '@/components/StepDots';
import { Button, Card, ListRow, Screen, Text } from '@/components/ui';
import { TRIAL_DAYS } from '@/features/account/trial';
import { TrialOffer } from '@/features/plan/TrialOffer';
import { EmailSignIn } from '@/features/sync/EmailSignIn';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/**
 * Sign up now, or try the app first. Comes after the privacy notice (an email address is personal data)
 * and before the family questions, so nothing typed is lost when the email link reopens the app.
 */
export default function AccountStep() {
  const { c } = useTheme();
  const signedIn = useSync((s) => s.status === 'signed_in' || s.status === 'on');
  const email = useSync((s) => s.email);
  const next = () => router.push('/onboarding/family');

  if (signedIn) {
    return (
      <Screen footer={<Button label="Set up my family" icon="arrow-forward" onPress={next} />}>
        <StepDots step={2} total={4} />
        <Card tone="accent" style={styles.row}>
          <Ionicons name="checkmark-circle" size={28} color={c.accent} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">You’re signed in</Text>
            {email ? (
              <Text variant="small" tone="muted">
                {email}
              </Text>
            ) : null}
          </View>
        </Card>
        <Card style={styles.list}>
          <ListRow
            icon="people"
            title="I already have a family here"
            subtitle="Join your partner, or get your data back with your recovery code"
            onPress={() => router.push('/onboarding/join')}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <View style={styles.head}>
          <Button label={`Try it for ${TRIAL_DAYS} days first`} variant="secondary" onPress={next} />
          <Text variant="small" tone="muted" align="center">
            After {TRIAL_DAYS} days the app asks you to sign in, and your 30 days of Family start then. What you saved stays.
          </Text>
        </View>
      }
    >
      <StepDots step={2} total={4} />
      <View style={styles.head}>
        <Text variant="title">Sign up now, or try it first</Text>
        <Text tone="muted">An account is free and needs only your email address. With it you can turn on a backup and share with your partner.</Text>
      </View>
      <TrialOffer />
      <EmailSignIn />
      <Text variant="small" tone="muted">
        Already have an account? Enter the same email.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.sm },
  list: { padding: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: 2 },
});
