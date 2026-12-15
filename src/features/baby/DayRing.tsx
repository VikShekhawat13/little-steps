import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { Text } from '@/components/ui';
import { formatDuration } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { GROUPS } from './labels';
import { handAt, ringArc } from './ring';
import type { daySummary, StripPart } from './stats';

type Props = { parts: StripPart[]; nowAt: number; sum: ReturnType<typeof daySummary> };

/** "The day as a clock": everything logged today on one ring, from midnight at the top. */
export function DayRing({ parts, nowAt, sum }: Props) {
  const { c, groups } = useTheme();
  const [w, setW] = useState(0);
  const size = Math.min(w, 300);
  const cx = size / 2;
  const r = size / 2 - 26;
  const hand = handAt(nowAt, cx, cx, r - 26);
  const spoken = [`${sum.feeds} feeds`, `${sum.nappies} nappies`, sum.sleepMs ? `${formatDuration(sum.sleepMs)} of sleep` : null].filter(Boolean).join(', ');
  return (
    <View style={styles.wrap} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <View accessible accessibilityRole="image" accessibilityLabel={`Today so far: ${spoken}`}>
        {size > 0 ? (
          <Svg width={size} height={size}>
            <Circle cx={cx} cy={cx} r={r} stroke={c.surfaceAlt} strokeWidth={24} fill="none" />
            {parts.map((p, i) => (
              <Path key={i} d={ringArc(p.from, p.width, cx, cx, r)} stroke={groups[p.group].strong} strokeWidth={24} fill="none" />
            ))}
            <Line x1={cx} y1={cx} x2={hand[0]} y2={hand[1]} stroke={c.text} strokeWidth={2.5} strokeLinecap="round" />
            <Circle cx={cx} cy={cx} r={5} fill={c.text} />
            <SvgText x={cx} y={12} fontSize={11} fill={c.textMuted} textAnchor="middle">
              midnight
            </SvgText>
            <SvgText x={size - 2} y={cx + 4} fontSize={11} fill={c.textMuted} textAnchor="end">
              6 am
            </SvgText>
            <SvgText x={cx} y={size - 2} fontSize={11} fill={c.textMuted} textAnchor="middle">
              noon
            </SvgText>
            <SvgText x={2} y={cx + 4} fontSize={11} fill={c.textMuted}>
              6 pm
            </SvgText>
          </Svg>
        ) : null}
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
  wrap: { alignItems: 'center', gap: space.sm },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.md, rowGap: space.xs },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
