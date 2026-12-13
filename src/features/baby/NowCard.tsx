import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { formatDuration, formatStopwatch, formatTime } from '@/lib/dates';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { nameOf, tapNoTimer, tapStop } from './actions';
import { groupOf } from './labels';
import type { BabyLog } from './repo';

/** What is going on right now. Either parent can stop what the other one started. */
export function NowCard({ running, wokeAt, now }: { running: BabyLog[]; wokeAt: string | null; now: number }) {
  const { groups } = useTheme();
  const asleep = running.some((x) => x.kind === 'sleep');
  const awakeMs = wokeAt && !asleep ? now - Date.parse(wokeAt) : -1;
  // After a day without a sleep logged, "awake for 30 hours" would only mean that notes are missing.
  const awake = awakeMs >= 0 && awakeMs < 86_400_000;
  if (!running.length && !awake) return null;
  return (
    <Card style={styles.card}>
      {running.map((x) => (
        <View key={x.id} style={styles.row}>
          <View style={[styles.bar, { backgroundColor: groups[groupOf(x)].strong }]} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">{x.kind === 'sleep' ? 'Asleep' : nameOf(x)}</Text>
            <Text variant="small" tone="muted" style={styles.clock}>
              {formatStopwatch(Math.max(0, now - Date.parse(x.at)))} · {formatTime(x.at)}
            </Text>
          </View>
          {x.kind === 'sleep' ? null : <Button label="No timer" variant="ghost" size="md" onPress={() => void tapNoTimer(x)} />}
          <Button label={x.kind === 'sleep' ? 'Woke up' : 'Stop'} size="md" onPress={() => void tapStop(x)} />
        </View>
      ))}
      {awake ? <Text variant="bodyStrong">☀️ {awakeMs < 60_000 ? 'Just woke up' : `Awake for ${formatDuration(Math.floor(awakeMs / 60_000) * 60_000)}`}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bar: { width: 6, alignSelf: 'stretch', borderRadius: radius.pill },
  clock: { fontVariant: ['tabular-nums'] },
  flex: { flex: 1 },
});
