import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ChipGroup, EmptyState, Screen, Text } from '@/components/ui';
import { useFirsts } from '@/features/baby/firsts';
import { firstEmoji, FIRSTS } from '@/features/baby/labels';
import { useHousehold } from '@/features/household/repo';
import { formatAge, formatDate } from '@/lib/dates';
import { space } from '@/theme/tokens';

/** A diary of firsts. No ages or targets. */
export default function Firsts() {
  const { child } = useLocalSearchParams<{ child?: string }>();
  const { data: family } = useHousehold();
  const baby = family?.children.find((x) => x.id === child) ?? family?.children[0];
  const { data } = useFirsts(baby?.id);
  if (!baby || !data) return <Screen noTopInset>{null}</Screen>;
  const left = FIRSTS.filter((f) => !data.some((x) => x.template_ref === f.ref));
  const add = (moment?: string) => router.push({ pathname: '/care/first-edit', params: { child: baby.id, ...(moment ? { moment } : null) } });

  return (
    <Screen noTopInset>
      <Text tone="muted">Every baby has their own order and their own pace. This is just for remembering.</Text>
      {data.map((x) => (
        <Card
          key={x.id}
          style={styles.row}
          onPress={() => router.push({ pathname: '/care/first-edit', params: { id: x.id, child: baby.id } })}
          accessibilityLabel={`${x.title}, ${formatDate(x.happened_on)}. Edit`}
        >
          <Text variant="title">{firstEmoji(x.template_ref)}</Text>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{x.title}</Text>
            <Text variant="small" tone="muted">
              {formatDate(x.happened_on)} · {formatAge(baby.birth_date, x.happened_on)}
            </Text>
            {x.note ? <Text variant="small">{x.note}</Text> : null}
          </View>
        </Card>
      ))}
      {!data.length ? <EmptyState icon="star-outline" title="The first one is coming" body="Tap a moment below when it happens." /> : null}
      {left.length ? (
        <ChipGroup label="Add a moment" compact options={left.map((f) => ({ value: f.ref, label: f.label, emoji: f.emoji }))} value={null} onChange={(r) => r && add(r)} />
      ) : null}
      <Button label="Something else" icon="add" variant="secondary" onPress={() => add()} />
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: space.md }, flex: { flex: 1 } });
