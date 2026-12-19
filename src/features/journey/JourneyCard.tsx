import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import type { Child } from '@/features/household/repo';
import { formatHour } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { pregnancyInsights } from './journey';
import { useJourney } from './repo';

/** The pregnancy at a glance on the parent's own tab, and the way into the whole story. */
export function JourneyCard({ babies }: { babies: Child[] }) {
  const { data: j } = useJourney(babies, false);
  if (!j) return null;
  const x = j.dueDate ? pregnancyInsights(j.data, j.dueDate, j.birth) : null;
  const stats = x
    ? [
        { value: x.weeks, label: x.weeks === 1 ? 'week' : 'weeks' },
        { value: x.kicks, label: x.kicks === 1 ? 'kick' : 'kicks' },
        { value: x.visits, label: x.visits === 1 ? 'visit' : 'visits' },
        { value: x.letters, label: x.letters === 1 ? 'letter' : 'letters' },
      ].filter((s) => s.value > 0)
    : [];
  return (
    <Card style={styles.card}>
      <View>
        <Text variant="heading">Journey so far</Text>
        <Text variant="small" tone="muted">
          {x ? 'Your pregnancy, as you noted it' : 'Every chapter since the first day'}
        </Text>
      </View>
      {stats.length ? (
        <View style={styles.stats}>
          {stats.map((s) => (
            <View key={s.label} style={styles.stat} accessible accessibilityLabel={`${s.value} ${s.label}`}>
              <Text variant="title" align="center">
                {s.value}
              </Text>
              <Text variant="small" tone="muted" align="center">
                {s.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {x?.busiest ? (
        <Text>
          👣 Most kicks were noted between {formatHour(x.busiest.from)} and {formatHour(x.busiest.to)}.
        </Text>
      ) : null}
      <Button label="See the whole journey" icon="trail-sign" variant="secondary" size="md" onPress={() => router.push('/care/journey')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  stats: { flexDirection: 'row' },
  stat: { flex: 1 },
});
