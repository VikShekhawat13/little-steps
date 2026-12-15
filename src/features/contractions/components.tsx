import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { useReducedMotion } from '@/components/looks/motion';
import { Text } from '@/components/ui';
import { dayOf, formatDuration, formatStopwatch, formatTime, relativeDay } from '@/lib/dates';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { barShare, BREATH_IN_MS, BREATH_MS, breathPhase, hourHills, type TimedContraction } from './stats';

const native = Platform.OS !== 'web';
const SMALL = 0.74;

type TapProps = { running: TimedContraction | undefined; now: number; onPress: () => void };

/** "Breathe with it": while a contraction is timed, the circle grows for 4 seconds and shrinks for 6. */
export function BreathButton({ running, now, onPress }: TapProps) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(SMALL));
  const startedAt = running ? Date.parse(running.started_at) : null;

  useEffect(() => {
    v.stopAnimation();
    if (startedAt == null || reduced) {
      v.setValue(SMALL);
      return;
    }
    // Start in step with the words, wherever in the breath this is.
    const { inhale, leftMs } = breathPhase(Date.now() - startedAt);
    const go = (toValue: number, duration: number) =>
      Animated.timing(v, { toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: native });
    const loop = Animated.loop(Animated.sequence([go(1, BREATH_IN_MS), go(SMALL, BREATH_MS - BREATH_IN_MS)]));
    const first = inhale ? Animated.sequence([go(1, leftMs), go(SMALL, BREATH_MS - BREATH_IN_MS)]) : go(SMALL, leftMs);
    if (!inhale) v.setValue(SMALL + (1 - SMALL) * (leftMs / (BREATH_MS - BREATH_IN_MS)));
    first.start(({ finished }) => finished && loop.start());
    return () => {
      first.stop();
      loop.stop();
    };
  }, [startedAt, reduced, v]);

  const elapsed = startedAt == null ? 0 : now - startedAt;
  const inhale = breathPhase(elapsed).inhale;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={running ? 'Contraction ended' : 'Contraction started'}
      onPress={onPress}
      style={styles.breath}
    >
      <Animated.View
        style={[
          styles.circle,
          { backgroundColor: running ? c.secondarySoft : c.primarySoft, borderColor: running ? c.secondary : c.primary, transform: [{ scale: v }] },
        ]}
      />
      <View style={styles.inside} importantForAccessibility="no-hide-descendants">
        {running ? (
          <>
            <Text variant="heading" style={{ color: c.text }}>
              {inhale ? 'Breathe in' : 'Breathe out'}
            </Text>
            <Text style={[styles.clock, { color: c.text }]}>{formatStopwatch(elapsed)}</Text>
            <Text variant="bodyStrong" tone="secondary">
              Tap when it ends
            </Text>
          </>
        ) : (
          <>
            <Ionicons name="play" size={34} color={c.primary} />
            <Text variant="heading" style={{ color: c.text }}>
              Tap when it starts
            </Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

/** "See the rhythm": a wide button at the bottom of the screen, easy to reach with a thumb. */
export function WideButton({ running, now, onPress }: TapProps) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={running ? 'Contraction ended' : 'Contraction started'}
      onPress={onPress}
      style={({ pressed }) => [styles.wide, { backgroundColor: running ? c.secondary : c.primary, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      <Ionicons name={running ? 'stop' : 'play'} size={28} color={c.textOnPrimary} />
      {running ? <Text style={[styles.clock, { color: c.textOnPrimary }]}>{formatStopwatch(now - Date.parse(running.started_at))}</Text> : null}
      <Text variant="heading" style={{ color: c.textOnPrimary }}>
        {running ? 'Tap when it ends' : 'Tap when it starts'}
      </Text>
    </Pressable>
  );
}

/** The last hour as soft hills: where each one started, and as big as it was long. */
export function HourHills({ list, now }: { list: TimedContraction[]; now: number }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const h = 64;
  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} importantForAccessibility="no-hide-descendants">
      {w > 0 ? (
        <Svg width={w} height={h}>
          <Line x1={0} y1={h - 2} x2={w} y2={h - 2} stroke={c.border} strokeWidth={2} />
          {hourHills(list, now, w, h).map((d, i) => (
            <Path key={i} d={d} fill={c.secondarySoft} stroke={c.secondary} strokeWidth={2} />
          ))}
        </Svg>
      ) : (
        <View style={{ height: h }} />
      )}
      <View style={styles.ends}>
        <Text variant="small" tone="muted">
          An hour ago
        </Text>
        <Text variant="small" tone="muted">
          Now
        </Text>
      </View>
    </View>
  );
}

/** One line of the list, with a bar as long as the contraction lasted. */
export function ContractionRow({ x, now, first, onDelete }: { x: TimedContraction; now: number; first: boolean; onDelete: () => void }) {
  const { c } = useTheme();
  const ms = x.lastedMs ?? Math.max(0, now - Date.parse(x.started_at));
  return (
    <View style={[styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
      <View style={styles.flex}>
        <View style={styles.line}>
          <Text variant="bodyStrong" style={styles.when}>
            {relativeDay(dayOf(x.started_at))}, {formatTime(x.started_at)}
          </Text>
          <Text variant="bodyStrong">{x.lastedMs == null ? formatStopwatch(ms) : formatDuration(ms)}</Text>
        </View>
        <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
          <View style={[styles.bar, { width: `${barShare(ms) * 100}%`, backgroundColor: x.lastedMs == null ? c.secondary : c.primary }]} />
        </View>
        <Text variant="small" tone="muted">
          {x.lastedMs == null ? 'Running now' : x.sincePreviousMs == null ? 'The first of this group' : `${formatDuration(x.sincePreviousMs)} after the one before`}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Delete contraction at ${formatTime(x.started_at)}`} hitSlop={8} onPress={onDelete} style={styles.delete}>
        <Ionicons name="trash-outline" size={20} color={c.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  breath: { width: 260, height: 260, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  circle: { position: 'absolute', width: 260, height: 260, borderRadius: 130, borderWidth: 2 },
  inside: { alignItems: 'center', gap: space.xs, padding: space.lg },
  clock: { fontFamily: 'Nunito_800ExtraBold', fontSize: 40, lineHeight: 48, fontVariant: ['tabular-nums'] },
  wide: { minHeight: 96, borderRadius: radius.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.lg },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  when: { flex: 1 },
  track: { height: 12, borderRadius: radius.pill, overflow: 'hidden', marginVertical: space.xs },
  bar: { height: 12, borderRadius: radius.pill },
  delete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
