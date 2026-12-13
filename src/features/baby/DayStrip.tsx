import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { formatDuration } from '@/lib/dates';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { GROUPS } from './labels';
import type { daySummary, StripPart } from './stats';

const HOURS = ['12 am', '6 am', 'noon', '6 pm', '12 am'];

type Props = {
  parts: StripPart[];
  /** How much of the day has passed, 0 to 1. */
  nowAt: number;
  sum: ReturnType<typeof daySummary>;
};

/** The day from midnight to midnight, filling with colour as things are logged. */
export function DayStrip({ parts, nowAt, sum }: Props) {
  const { c, groups } = useTheme();
  const spoken = [
    `${sum.feeds} feeds`,
    `${sum.nappies} nappies`,
    sum.sleepMs ? `${formatDuration(sum.sleepMs)} of sleep` : null,
    sum.playMs ? `${formatDuration(sum.playMs)} of play` : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Today so far: ${spoken}`} style={styles.wrap}>
      <View style={[styles.strip, { backgroundColor: c.surfaceAlt }]}>
        {[25, 50, 75].map((x) => (
          <View key={x} style={[styles.line, { left: `${x}%`, backgroundColor: c.border }]} />
        ))}
        {parts.map((p, i) => (
          <View key={i} style={[styles.part, { left: `${p.from * 100}%`, width: `${p.width * 100}%`, backgroundColor: groups[p.group].strong }]} />
        ))}
        <View style={[styles.now, { left: `${nowAt * 100}%`, backgroundColor: c.text }]} />
      </View>
      <View style={styles.hours}>
        {HOURS.map((h, i) => (
          <Text key={i} variant="small" tone="muted">
            {h}
          </Text>
        ))}
      </View>
      <View style={styles.legend}>
        {GROUPS.map((g) => (
          <View key={g.value} style={styles.key}>
            <View style={[styles.dot, { backgroundColor: groups[g.value].strong }]} />
            <Text variant="small" tone="muted">
              {g.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  strip: { height: 44, borderRadius: radius.sm, overflow: 'hidden' },
  line: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth },
  part: { position: 'absolute', top: 0, bottom: 0 },
  now: { position: 'absolute', top: 0, bottom: 0, width: 2 },
  hours: { flexDirection: 'row', justifyContent: 'space-between' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xs },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
