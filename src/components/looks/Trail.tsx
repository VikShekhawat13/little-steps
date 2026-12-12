import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { formatDate } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Crayon, Elephant } from './art';
import { trailPath, trailPoint, trailStops } from './journey';
import { useReducedMotion } from './motion';

const H = 46;
const PAD = 24;
const SAMPLES = Array.from({ length: 25 }, (_, i) => i / 24);

type Props = { dueDate: string; fraction: number; weeks: number };

/** The 40 weeks as a winding path. The marker walks to today; tap a stop to see when you reach it. */
export function Trail({ dueDate, fraction, weeks }: Props) {
  const { c, look } = useTheme();
  const reduced = useReducedMotion();
  const stops = trailStops(dueDate);
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [at] = useState(() => new Animated.Value(0));
  const inner = Math.max(0, width - PAD * 2);

  useEffect(() => {
    if (!inner) return;
    if (reduced) at.setValue(fraction);
    else
      Animated.timing(at, {
        toValue: fraction,
        duration: 1400,
        delay: 250,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
  }, [at, fraction, inner, reduced]);

  const next = stops.findIndex((s) => s.week > weeks);
  const index = picked ?? (next === -1 ? stops.length - 1 : next);
  const shown = stops[index];
  const along = (axis: 'x' | 'y') =>
    at.interpolate({ inputRange: SAMPLES, outputRange: SAMPLES.map((t) => trailPoint(t, inner, H)[axis]) });

  return (
    <View style={styles.wrap}>
      <View style={styles.track} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {inner > 0 ? (
          <>
            <View style={styles.path}>
              <Svg width={inner + 12} height={H + 12} viewBox={`-6 -6 ${inner + 12} ${H + 12}`}>
                <Path d={trailPath(0, 1, inner, H)} stroke={c.border} strokeWidth={7} strokeLinecap="round" fill="none" />
                <Path
                  d={trailPath(0, fraction, inner, H)}
                  stroke={look === 'jungle' ? c.accent : c.primary}
                  strokeWidth={7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </Svg>
            </View>
            {stops.map((s, i) => {
              const p = trailPoint(s.week / 40, inner, H);
              const selected = i === index;
              return (
                <Pressable
                  key={s.week}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Week ${s.week}, ${s.title}, ${formatDate(s.date)}`}
                  onPress={() => {
                    void haptic.tap();
                    setPicked(i);
                  }}
                  style={[styles.stop, { left: PAD + p.x - 22, top: PAD + p.y - 22 }]}
                >
                  <View
                    style={[
                      styles.dot,
                      { borderColor: selected ? c.primary : c.textMuted, backgroundColor: weeks >= s.week ? c.accent : c.surface },
                      selected && styles.dotOn,
                    ]}
                  />
                </Pressable>
              );
            })}
            <Animated.View
              style={[styles.marker, { transform: [{ translateX: along('x') }, { translateY: along('y') }] }]}
            >
              {look === 'crayon' ? (
                <Crayon size={34} color={c.primary} ink={c.text} />
              ) : (
                <Elephant size={40} body="#A9C8D5" ear="#7FA5B7" ink="#1B3A2B" wearing="flowers" />
              )}
            </Animated.View>
          </>
        ) : null}
      </View>
      <View style={styles.caption} accessibilityLiveRegion="polite">
        <View style={styles.flex}>
          <Text variant="bodyStrong">{shown.title}</Text>
          <Text variant="small" tone="muted">
            Week {shown.week} · {formatDate(shown.date)}
          </Text>
        </View>
        <Text variant="small" tone="muted">
          Tap a stop
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  track: { height: H + PAD * 2 },
  path: { position: 'absolute', left: PAD - 6, top: PAD - 6 },
  stop: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 3 },
  dotOn: { width: 22, height: 22, borderRadius: 11 },
  marker: { position: 'absolute', left: PAD - 20, top: PAD - 34, pointerEvents: 'none' },
  caption: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
});
