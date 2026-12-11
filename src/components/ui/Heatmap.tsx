import { StyleSheet, View } from 'react-native';

import { blockShortLabel, type Heatmap as HeatmapData } from '@/features/observations/stats';
import { formatDate, parseISODate } from '@/lib/dates';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

/** Days down the side, time-of-day blocks across the top; darker = more events. */
export function Heatmap({ data, unit = 'movements' }: { data: HeatmapData; unit?: string }) {
  const { c } = useTheme();
  const blocks = data.cells[0]?.length ?? 0;
  const level = (n: number) => (n === 0 || data.max === 0 ? 0 : Math.max(0.22, n / data.max));

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`Heatmap of ${unit} by day and time of day, ${data.total} in total`}
    >
      <View style={styles.row}>
        <View style={styles.dayCol} />
        {Array.from({ length: blocks }, (_, b) => (
          <Text key={b} variant="small" tone="muted" align="center" style={styles.cellHead}>
            {blockShortLabel(b, data.blockHours)}
          </Text>
        ))}
      </View>
      {data.days.map((day, di) => (
        <View key={day} style={styles.row}>
          <Text variant="small" tone="muted" style={styles.dayCol}>
            {parseISODate(day).toLocaleDateString('en-IN', { weekday: 'short' })}
          </Text>
          {data.cells[di].map((n, b) => {
            const a = level(n);
            return (
              <View
                key={b}
                accessibilityLabel={`${formatDate(day, { year: false })}: ${n} ${unit}`}
                style={[
                  styles.cell,
                  { backgroundColor: a === 0 ? c.surfaceAlt : c.primary, opacity: a === 0 ? 1 : a },
                ]}
              >
                {n > 0 ? (
                  <Text variant="small" style={[styles.count, { color: a > 0.55 ? c.textOnPrimary : c.text }]}>
                    {n}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dayCol: { width: 34 },
  cellHead: { flex: 1, fontSize: 11 },
  cell: { flex: 1, aspectRatio: 1, maxHeight: 40, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 11, lineHeight: 14 },
});
