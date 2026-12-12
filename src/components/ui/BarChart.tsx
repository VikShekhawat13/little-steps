import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

const HEIGHT = 110;

/** Simple bars with the number on top. `null` means nothing was logged, shown as a dash instead of a zero. */
export function BarChart({ bars, label }: { bars: { key: string; name: string; value: number | null; text: string }[]; label: string }) {
  const { c } = useTheme();
  const max = Math.max(1, ...bars.map((b) => b.value ?? 0));
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel={`${label}: ${bars.map((b) => `${b.name} ${b.value == null ? 'nothing logged' : b.text}`).join(', ')}`}>
      {bars.map((b) => (
        <View key={b.key} style={styles.col}>
          <View style={styles.plot}>
            <Text variant="small" align="center" tone={b.value == null ? 'muted' : 'default'}>
              {b.value == null ? '–' : b.text}
            </Text>
            {b.value == null ? null : <View style={[styles.bar, { height: Math.max(4, (b.value / max) * (HEIGHT - 24)), backgroundColor: c.primary }]} />}
          </View>
          <Text variant="small" tone="muted" align="center" numberOfLines={1}>
            {b.name}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs },
  col: { flex: 1, gap: space.xs },
  plot: { height: HEIGHT, justifyContent: 'flex-end', gap: 2 },
  bar: { borderTopLeftRadius: 6, borderTopRightRadius: 6, marginHorizontal: 4 },
});
