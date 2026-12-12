import { useIsFocused } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from '@/lib/haptics';

const native = Platform.OS !== 'web';

/** True when the phone's "remove animations" setting is on. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduced(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/** A 0→1→0 loop that only runs while the screen is in view, so it costs nothing in the background. */
export function useIdleLoop(ms: number): Animated.Value {
  const [v] = useState(() => new Animated.Value(0));
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!focused || reduced) return;
    const step = (toValue: number) =>
      Animated.timing(v, { toValue, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: native });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => {
      loop.stop();
      v.setValue(0);
    };
  }, [v, ms, focused, reduced]);
  return v;
}

type TapProps = {
  label: string;
  onPress: () => void;
  /** How it reacts: a hop, or a sway from the base. */
  move?: 'hop' | 'sway';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** A piece of scenery that reacts when touched. */
export function Tappable({ label, onPress, move = 'hop', style, children }: TapProps) {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  const transform =
    move === 'hop'
      ? [
          { translateY: v.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [0, -14, 2, 0] }) },
          { scale: v.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [1, 1.06, 0.97, 1] }) },
        ]
      : [{ rotate: v.interpolate({ inputRange: [0, 0.2, 0.5, 0.75, 1], outputRange: ['0deg', '-10deg', '8deg', '-4deg', '0deg'] }) }];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={style}
      onPress={() => {
        void haptic.tap();
        if (!reduced) {
          v.setValue(0);
          Animated.timing(v, { toValue: 1, duration: move === 'hop' ? 420 : 650, useNativeDriver: native }).start();
        }
        onPress();
      }}
    >
      <Animated.View style={{ transform, transformOrigin: 'bottom' }}>{children}</Animated.View>
    </Pressable>
  );
}

type BurstProps = {
  /** Changing this number sets off a new burst. Zero never does. */
  trigger: number;
  count?: number;
  distance: number;
  render: (index: number) => ReactNode;
};

/** Small pieces that fly out from the centre of the parent and fade. */
export function Burst({ trigger, count = 8, distance, render }: BurstProps) {
  const [v] = useState(() => new Animated.Value(1));
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!trigger || reduced) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 750, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [trigger, reduced, v]);
  return (
    <View style={[StyleSheet.absoluteFill, styles.burst]} importantForAccessibility="no-hide-descendants">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + 0.3;
        const reach = distance * (i % 2 ? 1 : 0.8);
        return (
          <Animated.View
            key={i}
            style={[
              styles.piece,
              {
                opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
                transform: [
                  { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * reach] }) },
                  { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * reach] }) },
                  { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', i % 2 ? '160deg' : '-160deg'] }) },
                  { scale: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1, 0.7] }) },
                ],
              },
            ]}
          >
            {render(i)}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  burst: { alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  piece: { position: 'absolute' },
});
