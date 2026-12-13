import { StyleSheet } from 'react-native';

import { Button, Card, EmptyState, Screen, showToast, Text } from '@/components/ui';
import { LogRow } from '@/features/baby/components';
import { closeDetails, isRunning, useWaitingDetails } from '@/features/baby/repo';
import { detailsWelcome } from '@/features/reminders/babyReminders';
import { goBackOr } from '@/lib/nav';
import { space } from '@/theme/tokens';

/** Opened from a kind note: what was saved with one tap lately, to add to or to leave as it is. */
export default function Details() {
  const { data } = useWaitingDetails();
  if (!data) return <Screen noTopInset>{null}</Screen>;
  const waiting = data.filter((x) => !isRunning(x));
  if (!waiting.length) {
    return (
      <Screen noTopInset>
        <EmptyState icon="heart-outline" title="All lovely as it is" body="Your entries are saved. You can open any of them later on the Baby tab." />
      </Screen>
    );
  }
  const done = async () => {
    await closeDetails(waiting.map((x) => x.id));
    await detailsWelcome();
    showToast('Lovely, saved as it is', 'checkmark-circle');
    goBackOr('/kicks');
  };
  return (
    <Screen noTopInset footer={<Button label="That’s all" icon="checkmark" variant="secondary" onPress={() => void done()} />}>
      <Text tone="muted">These are saved and count already. Tap one if you want to add a little more.</Text>
      <Card style={styles.list}>
        {waiting.map((x) => (
          <LogRow key={x.id} log={x} />
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ list: { padding: space.xs } });
