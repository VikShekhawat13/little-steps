import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/theme/useTheme';
import { BlossomShape, HeartShape, LeafShape, StrokeShape } from './art';
import { crayons } from './crayons';
import { Burst, useReducedMotion } from './motion';

type Props = { size: number; count: number; goal: number; children: ReactNode };

/**
 * The counting ring for the playful looks: every tap adds a leaf to the wreath, or a crayon stroke.
 * Past the goal, the same pieces gain a heart or a blossom. It decorates the count and never rates it.
 */
export function TokenRing({ size, count, goal, children }: Props) {
  const { c, look } = useTheme();
  const token = Math.round(size * 0.14);
  const r = (size - token) / 2;
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View style={StyleSheet.absoluteFill}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.border} strokeWidth={2} strokeDasharray="2 7" fill="none" />
        </Svg>
      </View>
      {Array.from({ length: goal }, (_, i) => {
        const angle = (i / goal) * Math.PI * 2 - Math.PI / 2;
        const turn = (i / goal) * 360;
        return (
          <View
            key={i}
            style={[
              styles.piece,
              {
                left: size / 2 + Math.cos(angle) * r - token / 2,
                top: size / 2 + Math.sin(angle) * r - token / 2,
                transform: [{ rotate: `${turn}deg` }],
              },
            ]}
          >
            <Token size={token} index={i} turn={turn} on={count > i} extra={count > goal + i} />
          </View>
        );
      })}
      <Burst
        trigger={count}
        count={count === goal ? 14 : 7}
        distance={size * 0.56}
        render={(i) =>
          look === 'crayon' ? (
            <StrokeShape size={22} color={crayons[(count + i) % crayons.length]} />
          ) : (
            <LeafShape size={22} color={i % 2 ? c.accent : c.primary} vein={c.surface} />
          )
        }
      />
      {children}
    </View>
  );
}

function Token({ size, index, turn, on, extra }: { size: number; index: number; turn: number; on: boolean; extra: boolean }) {
  const { c, look } = useTheme();
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    if (reduced) v.setValue(on ? 1 : 0);
    else
      Animated.spring(v, { toValue: on ? 1 : 0, friction: 4, tension: 90, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [v, on, reduced]);
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View style={[styles.empty, { backgroundColor: c.border }]} />
      <Animated.View style={[styles.piece, { transform: [{ scale: v }] }]}>
        {look === 'crayon' ? (
          <StrokeShape size={size} color={crayons[index % crayons.length]} />
        ) : (
          <LeafShape size={size} color={c.accent} vein={c.surface} />
        )}
      </Animated.View>
      {extra ? (
        <View style={[styles.piece, { transform: [{ rotate: `${-turn}deg` }] }]}>
          {look === 'crayon' ? <HeartShape size={size * 0.5} color={c.text} /> : <BlossomShape size={size * 0.75} />}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  empty: { width: 8, height: 8, borderRadius: 4 },
  piece: { position: 'absolute' },
});
