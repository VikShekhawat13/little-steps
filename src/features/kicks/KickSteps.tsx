import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { crayons } from '@/components/looks/crayons';
import { Foot } from '@/components/looks/Foot';
import { useReducedMotion } from '@/components/looks/motion';
import { Text } from '@/components/ui';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { smoothPath, STAR, STEPS, toGoal } from './path';

type Props = { count: number; goal: number; paused: boolean; onTap: () => void };

const native = Platform.OS !== 'web';
const BOTTOM = 96;

/** "Little steps": the whole area is the button, and every movement leaves a footprint on the way to a star. */
export function KickSteps({ count, goal, paused, onTap }: Props) {
  const { c, look } = useTheme();
  const reduced = useReducedMotion();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [hop] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!count || reduced) return;
    hop.setValue(0);
    Animated.spring(hop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: native }).start();
  }, [count, reduced, hop]);

  const area = { w: box.w, h: Math.max(0, box.h - BOTTOM) };
  const at = ([x, y]: readonly [number, number]) => [x * area.w, y * area.h + 12] as const;
  const newest = Math.min(count, goal) - 1;
  const size = Math.round(Math.min(34, Math.max(24, area.h / 13)));
  const colorOf = (i: number) => (look === 'crayon' ? crayons[i % crayons.length] : i % 2 ? c.secondary : c.primary);
  const hopStyle = {
    opacity: hop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
      { scale: hop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.4, 1.12, 1] }) },
    ],
  };
  const reached = count >= goal;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Count a movement. ${count} so far.`}
      accessibilityHint={paused ? 'Counting is paused' : undefined}
      onPress={onTap}
      onLayout={(e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={[styles.fill, paused && styles.paused]}
    >
      {area.w > 0 ? (
        <View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
          <Svg width={area.w} height={area.h + 24} style={StyleSheet.absoluteFill}>
            <Path
              d={smoothPath([...STEPS, STAR].map(at))}
              stroke={c.border}
              strokeWidth={3}
              strokeDasharray="2 10"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
          {STEPS.map((p, i) => {
            const [x, y] = at(p);
            const on = i < count;
            const piece = <Foot size={size} color={on ? colorOf(i) : c.surfaceAlt} left={i % 2 === 0} />;
            return (
              <View
                key={i}
                style={[styles.at, { left: x - size / 3, top: y - size / 2, transform: [{ rotate: i % 2 ? '16deg' : '-16deg' }] }]}
              >
                {i === newest ? <Animated.View style={hopStyle}>{piece}</Animated.View> : piece}
              </View>
            );
          })}
          <Animated.View
            style={[
              styles.at,
              styles.star,
              { left: at(STAR)[0] - 22, top: at(STAR)[1] - 22, backgroundColor: reached ? c.primary : c.surfaceAlt },
              reached && count > goal ? hopStyle : null,
            ]}
          >
            <Text style={[styles.starText, { color: reached ? c.textOnPrimary : c.textMuted }]}>★</Text>
          </Animated.View>
        </View>
      ) : null}
      <View style={styles.bottom}>
        <View style={styles.flex}>
          <Text style={[styles.count, { color: c.text }]}>{count}</Text>
          <Text variant="small" tone="muted">
            {toGoal(count, goal)}
          </Text>
        </View>
        <Text variant="bodyStrong" tone="primary">
          {paused ? 'Paused' : count === 0 ? 'Tap when baby moves' : 'Tap anywhere'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minHeight: 320 },
  paused: { opacity: 0.45 },
  at: { position: 'absolute' },
  star: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  starText: { fontSize: 22, lineHeight: 26 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, height: BOTTOM, flexDirection: 'row', alignItems: 'flex-end', gap: space.md, paddingBottom: space.sm },
  count: { fontFamily: 'Nunito_800ExtraBold', fontSize: 52, lineHeight: 58 },
  flex: { flex: 1 },
});
