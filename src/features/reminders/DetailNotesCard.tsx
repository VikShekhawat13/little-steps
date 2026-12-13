import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, showToast, Text } from '@/components/ui';
import { useSettings } from '@/features/settings/store';
import { space } from '@/theme/tokens';
import { askForNotifications } from './ask';
import { refreshReminders } from './reminders';

/** Asked once, after the first entry, so the question makes sense when it comes. */
export function DetailNotesCard() {
  const detailNotes = useSettings((s) => s.detailNotes);
  const set = useSettings((s) => s.set);
  if (detailNotes !== null) return null;
  const yes = async () => {
    if (!(await askForNotifications())) return;
    await set('detailNotes', true);
    await refreshReminders();
    showToast('Lovely. Talk to you later', 'heart');
  };
  const no = async () => {
    await set('detailNotes', false);
    showToast('Alright', 'checkmark-circle', { label: 'Change it later', run: () => router.push('/care/baby-reminders') });
  };
  return (
    <Card tone="secondary" style={styles.card}>
      <Text variant="bodyStrong">Busy hands? Details can wait.</Text>
      <Text variant="small">Shall the app send you a kind note a little later, in case you want to add some? Never at night, and at most two a day.</Text>
      <View style={styles.row}>
        <Button label="Yes, please" size="md" style={styles.flex} onPress={() => void yes()} />
        <Button label="No, thanks" variant="ghost" size="md" style={styles.flex} onPress={() => void no()} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ card: { gap: space.sm }, row: { flexDirection: 'row', gap: space.sm }, flex: { flex: 1 } });
