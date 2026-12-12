import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ChipGroup, EmptyState, Screen, Text } from '@/components/ui';
import { LogRow } from '@/features/baby/components';
import { KIND, type LogKind } from '@/features/baby/labels';
import { useBabyHistory, type BabyLog } from '@/features/baby/repo';
import { dayOf, relativeDay } from '@/lib/dates';
import { space } from '@/theme/tokens';

const KINDS = (Object.keys(KIND) as LogKind[]).map((k) => ({ value: k, label: KIND[k].title, emoji: KIND[k].emoji }));
const PAGE = 100;

export default function BabyHistory() {
  const { child } = useLocalSearchParams<{ child: string }>();
  const [kind, setKind] = useState<LogKind | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const { data } = useBabyHistory(child, kind, limit);

  const days = new Map<string, BabyLog[]>();
  for (const x of data ?? []) {
    const day = dayOf(x.at);
    days.set(day, [...(days.get(day) ?? []), x]);
  }

  return (
    <Screen noTopInset>
      <ChipGroup label="Show only (tap again for everything)" options={KINDS} value={kind} onChange={setKind} compact />
      {kind ? (
        <Button
          label={`Add a past ${KIND[kind].label.toLowerCase()}`}
          icon="add"
          variant="secondary"
          onPress={() => router.push({ pathname: '/care/baby-log', params: { kind, child } })}
        />
      ) : null}
      {[...days].map(([day, logs]) => (
        <View key={day} style={styles.day}>
          <Text variant="heading">{relativeDay(day)}</Text>
          <Card style={styles.list}>
            {logs.map((x) => (
              <LogRow key={x.id} log={x} />
            ))}
          </Card>
        </View>
      ))}
      {data && !data.length ? <EmptyState icon="time-outline" title="Nothing logged yet" body="What you log on the Baby tab is kept here." /> : null}
      {data && data.length === limit ? <Button label="Show older" variant="ghost" size="md" onPress={() => setLimit((n) => n + PAGE)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ day: { gap: space.sm }, list: { padding: space.xs } });
