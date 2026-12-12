import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { formatDuration, formatTime } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { KIND, methodLabel } from './labels';
import type { BabyLog } from './repo';

/** "Feed · Left breast · 15 min" */
export function describeLog(x: BabyLog): string {
  const lasted = x.ended_at ? formatDuration(Date.parse(x.ended_at) - Date.parse(x.at)) : x.kind === 'sleep' ? 'still asleep' : null;
  return [x.kind === 'medicine' ? (x.name ?? 'Medicine') : KIND[x.kind].label, methodLabel(x.method), x.dose, x.amount_ml ? `${x.amount_ml} ml` : null, lasted]
    .filter(Boolean)
    .join(' · ');
}

export function LogRow({ log }: { log: BabyLog }) {
  const { c } = useTheme();
  const text = describeLog(log);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text}, ${formatTime(log.at)}. Edit`}
      onPress={() => {
        void haptic.tap();
        router.push({ pathname: '/care/baby-log', params: { id: log.id } });
      }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surfaceAlt }]}
    >
      <Text variant="heading">{KIND[log.kind].emoji}</Text>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{text}</Text>
        {log.note ? (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {log.note}
          </Text>
        ) : null}
      </View>
      <Text variant="small" tone="muted">
        {formatTime(log.at)}
      </Text>
      <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 56, borderRadius: radius.md },
  flex: { flex: 1 },
});
