import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, EmptyState, Screen, Text } from '@/components/ui';
import { NoteRow } from '@/features/baby/components';
import { useBabyNotes, type BabyNote } from '@/features/baby/notes';
import { useHousehold } from '@/features/household/repo';
import { dayOf, relativeDay } from '@/lib/dates';
import { space } from '@/theme/tokens';

/** Everything noted about the baby, by day. */
export default function BabyNotes() {
  const { child } = useLocalSearchParams<{ child?: string }>();
  const { data: family } = useHousehold();
  const childId = child ?? family?.children[0]?.id;
  const { data } = useBabyNotes(childId);

  const days = new Map<string, BabyNote[]>();
  for (const x of data ?? []) {
    const day = dayOf(x.at);
    days.set(day, [...(days.get(day) ?? []), x]);
  }

  return (
    <Screen noTopInset>
      <Text tone="muted">Temperature, spit-up, crying, skin, cord, moving. Jot it down now, show it at the next visit.</Text>
      <Button label="Add a note" icon="add" disabled={!childId} onPress={() => router.push({ pathname: '/care/baby-note', params: { child: childId! } })} />
      {[...days].map(([day, notes]) => (
        <View key={day} style={styles.day}>
          <Text variant="heading">{relativeDay(day)}</Text>
          <Card style={styles.list}>
            {notes.map((n) => (
              <NoteRow key={n.id} note={n} />
            ))}
          </Card>
        </View>
      ))}
      {data && !data.length ? <EmptyState icon="document-text-outline" title="No notes yet" body="The little things you would forget by the next visit." /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ day: { gap: space.sm }, list: { padding: space.xs } });
