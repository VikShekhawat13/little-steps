import { StyleSheet, View } from 'react-native';

import { Screen, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { JoinFlow } from '@/features/sync/JoinFlow';
import { goBackOr } from '@/lib/nav';
import { space } from '@/theme/tokens';

export default function JoinPartnerStep() {
  const refreshGate = useBoot((s) => s.refreshGate);
  return (
    <Screen>
      <View style={styles.head}>
        <Text variant="title">Join your partner</Text>
        <Text tone="muted">If your partner already set up Little Steps, connect to the same family so you both see the same things.</Text>
      </View>
      <JoinFlow replacesData={false} onJoined={() => void refreshGate()} />
      <Text variant="small" tone="primary" align="center" onPress={() => goBackOr('/onboarding/family')} accessibilityRole="link" style={styles.link}>
        Set up a new family instead
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.sm },
  link: { paddingVertical: space.md },
});
