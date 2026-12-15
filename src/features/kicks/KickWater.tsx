import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { useIdleLoop, useReducedMotion } from '@/components/looks/motion';
import { Text } from '@/components/ui';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { toGoal } from './path';

type Props = { size: number; count: number; goal: number; paused: boolean; onTap: () => void };

const native = Platform.OS !== 'web';

/** "Still water": a slowly breathing circle, and two soft rings that spread from every tap. */
export function KickWater({ size, count, goal, paused, onTap }: Props) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const idle = useIdleLoop(2600);
  const [rings] = useState(() => [new Animated.Value(1), new Animated.Value(1)]);

  useEffect(() => {
    if (!count || reduced) return;
    rings.forEach((r, i) => {
      r.setValue(0);
      Animated.timing(r, { toValue: 1, duration: 1200, delay: i * 180, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
    });
  }, [count, reduced, rings]);

  const ring = (r: Animated.Value, color: string) => (
    <Animated.View
      style={[
        styles.ring,
        {
          width: size * 0.62,
          height: size * 0.62,
          borderRadius: size,
          borderColor: color,
          opacity: r.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
          transform: [{ scale: r.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.6] }) }],
        },
      ]}
    />
  );

  return (
    <View style={styles.center}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Count a movement. ${count} so far.`}
        accessibilityHint={paused ? 'Counting is paused' : undefined}
        onPress={onTap}
        style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.97 : 1 }] }, paused && styles.paused]}
      >
        <Animated.View
          style={[
            styles.circle,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: c.secondarySoft,
              borderColor: c.secondary,
              transform: [{ scale: idle.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) }],
            },
          ]}
        >
          {ring(rings[0], c.secondary)}
          {ring(rings[1], c.primary)}
          <Text style={[styles.count, { color: c.text }]}>{count}</Text>
          <Text variant="bodyStrong" style={{ color: c.text }}>
            {paused ? 'Paused' : 'Tap when baby moves'}
          </Text>
        </Animated.View>
      </Pressable>
      <View style={styles.dots} accessible accessibilityLabel={toGoal(count, goal)}>
        {Array.from({ length: goal }, (_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i < count ? c.secondary : c.surfaceAlt }]} />
        ))}
      </View>
      <Text variant="small" tone="muted" align="center">
        {toGoal(count, goal)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.md },
  paused: { opacity: 0.45 },
  circle: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, overflow: 'hidden' },
  ring: { position: 'absolute', borderWidth: 2 },
  count: { fontFamily: 'Nunito_800ExtraBold', fontSize: 64, lineHeight: 72 },
  dots: { flexDirection: 'row', gap: 7 },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
