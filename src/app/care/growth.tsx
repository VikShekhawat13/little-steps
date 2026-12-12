import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, EmptyState, LineChart, ListRow, Screen, Segmented, Text } from '@/components/ui';
import { describeGrowth, formatMeasure, measureOf, MEASURES, useGrowth, type Measure } from '@/features/baby/growth';
import { ageThen } from '@/features/baby/labels';
import { useHousehold } from '@/features/household/repo';
import { formatDate, parseISODate } from '@/lib/dates';
import { space } from '@/theme/tokens';

/** Weight, length and head size, exactly as typed. */
export default function GrowthScreen() {
  const { child } = useLocalSearchParams<{ child?: string }>();
  const { data: family } = useHousehold();
  const baby = family?.children.find((x) => x.id === child) ?? family?.children[0];
  const { data } = useGrowth(baby?.id);
  const [measure, setMeasure] = useState<Measure>('weight_g');
  if (!baby || !data) return <Screen noTopInset>{null}</Screen>;

  const series = data.filter((g) => g[measure] != null).reverse();
  const latest = series[series.length - 1];
  const name = measureOf(measure).label;

  return (
    <Screen noTopInset>
      <Button label="Add a measurement" icon="add" onPress={() => router.push({ pathname: '/care/growth-edit', params: { child: baby.id } })} />
      {data.length ? (
        <>
          <Segmented accessibilityLabel="Show" value={measure} onChange={setMeasure} options={MEASURES.map((m) => ({ value: m.key, label: m.label }))} />
          <Card style={styles.chart}>
            <Text variant="title">{latest ? formatMeasure(latest[measure]!, measure) : '–'}</Text>
            <Text variant="small" tone="muted">
              {latest ? `Latest, ${formatDate(latest.measured_on)}` : `No ${name.toLowerCase()} added yet`}
            </Text>
            {series.length > 1 ? (
              <>
                <LineChart
                  points={series.map((g) => ({ x: parseISODate(g.measured_on).getTime(), y: g[measure]! }))}
                  label={`${name} from ${formatMeasure(series[0][measure]!, measure)} to ${formatMeasure(latest[measure]!, measure)}, ${series.length} measurements`}
                />
                <View style={styles.ends}>
                  <Text variant="small" tone="muted">
                    {formatDate(series[0].measured_on, { year: false })}
                  </Text>
                  <Text variant="small" tone="muted">
                    {formatDate(latest.measured_on, { year: false })}
                  </Text>
                </View>
              </>
            ) : null}
          </Card>
          <Card style={styles.list}>
            {data.map((g) => (
              <ListRow
                key={g.id}
                icon="resize"
                title={describeGrowth(g)}
                subtitle={`${formatDate(g.measured_on)} · ${ageThen(baby.birth_date, g.measured_on)}${g.note ? ` · ${g.note}` : ''}`}
                onPress={() => router.push({ pathname: '/care/growth-edit', params: { id: g.id, child: baby.id } })}
              />
            ))}
          </Card>
        </>
      ) : (
        <EmptyState icon="resize-outline" title="Nothing measured yet" body="Copy the numbers from a visit, and watch the line grow." />
      )}
      <Text variant="small" tone="muted" align="center">
        These are your own numbers, as you typed them. You can show them at any visit.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chart: { gap: space.xs },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  list: { padding: space.xs },
});
