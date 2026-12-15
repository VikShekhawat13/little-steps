import { useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';

import { useIdleLoop, useReducedMotion } from '@/components/looks/motion';
import { Text } from '@/components/ui';
import { formatDuration, formatStopwatch, formatTime } from '@/lib/dates';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { tapNow, tapStop, tapTimer } from './actions';
import { sameTimer, type BabyLog, type TimerKind } from './repo';

const native = Platform.OS !== 'web';
const SLEEP: TimerKind = { kind: 'sleep', method: null };
const LEFT: TimerKind = { kind: 'feed', method: 'breast_left' };
const RIGHT: TimerKind = { kind: 'feed', method: 'breast_right' };

/** The timers these tiles show, so the "now" card above doesn't repeat them. */
export const shownOnTiles = (x: BabyLog) => [SLEEP, LEFT, RIGHT].some((t) => sameTimer(x, t));

type Props = { childId: string; running: BabyLog[]; wokeAt: string | null; now: number };

/** "Living tiles": big tiles for sleep, the two sides and nappies. More is in the groups below. */
export function LivingTiles({ childId, running, wokeAt, now }: Props) {
  const { c, groups, shape } = useTheme();
  const asleep = running.find((x) => sameTimer(x, SLEEP));
  const awakeMs = wokeAt && !asleep ? now - Date.parse(wokeAt) : -1;
  const tap = (t: TimerKind) => {
    const on = running.find((x) => sameTimer(x, t));
    void (on ? tapStop(on) : tapTimer(childId, t));
  };
  const nappy = (method: 'wet' | 'dirty' | 'both', label: string, tone: { soft: string; strong: string }) => (
    <Tile label={`${label} nappy`} hint="Saves it now" onPress={() => void tapNow(childId, 'nappy', method)} style={[styles.small, { backgroundColor: tone.soft, borderRadius: shape.card }]}>
      <Text variant="bodyStrong" style={{ color: c.text }}>
        {label}
      </Text>
    </Tile>
  );

  return (
    <View style={styles.wrap}>
      <Tile
        label={asleep ? 'Baby woke up' : 'Start sleep'}
        hint={asleep ? 'Stops the sleep timer' : 'Starts a timer'}
        onPress={() => tap(SLEEP)}
        style={[styles.sleep, { borderRadius: shape.card, backgroundColor: groups.sleep.soft }]}
      >
        {asleep ? <Night /> : null}
        <View style={styles.sleepText}>
          <Text variant="bodyStrong" style={{ color: asleep ? '#FFFFFF' : c.text }}>
            Sleep
          </Text>
          <Text style={[styles.big, { color: asleep ? '#FFFFFF' : c.text }]}>{asleep ? formatStopwatch(now - Date.parse(asleep.at)) : 'Start sleep'}</Text>
          <Text variant="small" style={{ color: asleep ? '#E9E7FB' : c.textMuted }}>
            {asleep
              ? `Asleep since ${formatTime(asleep.at)} · tap when baby wakes`
              : awakeMs >= 0 && awakeMs < 86_400_000
                ? awakeMs < 60_000
                  ? 'Just woke up'
                  : `Awake for ${formatDuration(Math.floor(awakeMs / 60_000) * 60_000)}`
                : 'Tap when baby falls asleep'}
          </Text>
        </View>
      </Tile>
      <View style={styles.row}>
        {([
          [LEFT, 'Left'],
          [RIGHT, 'Right'],
        ] as const).map(([t, side]) => {
          const on = running.find((x) => sameTimer(x, t));
          return (
            <Tile
              key={side}
              label={on ? `Stop the ${side.toLowerCase()} side` : `Feed, ${side.toLowerCase()} side`}
              hint={on ? 'Stops the timer' : 'Starts a timer'}
              onPress={() => tap(t)}
              style={[styles.feed, { borderRadius: shape.card, backgroundColor: on ? groups.eat.strong : groups.eat.soft }]}
            >
              <View style={styles.feedHead}>
                {on ? <Pulse color="#FFFFFF" /> : null}
                <Text variant="bodyStrong" style={{ color: on ? '#FFFFFF' : c.text }}>
                  Feed · {side}
                </Text>
              </View>
              <Text style={[styles.mid, { color: on ? '#FFFFFF' : c.text }]}>{on ? formatStopwatch(now - Date.parse(on.at)) : 'Start'}</Text>
            </Tile>
          );
        })}
      </View>
      <View style={styles.row}>
        {nappy('wet', 'Wet', groups.care)}
        {nappy('dirty', 'Dirty', groups.care)}
        {nappy('both', 'Both', groups.care)}
      </View>
    </View>
  );
}

function Tile({ label, hint, onPress, style, children }: { label: string; hint: string; onPress: () => void; style: object; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(1));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={() => {
        if (!reduced) {
          v.setValue(0.94);
          Animated.spring(v, { toValue: 1, friction: 4, tension: 160, useNativeDriver: native }).start();
        }
        onPress();
      }}
      style={styles.flexTile}
    >
      <Animated.View style={[style, styles.clip, { transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Night sky behind a running sleep: slow stars and a moon. */
function Night() {
  const a = useIdleLoop(2600);
  const b = useIdleLoop(3400);
  const d = useIdleLoop(4200);
  const stars: [number, number, Animated.Value][] = [
    [0.12, 0.2, a],
    [0.4, 0.32, b],
    [0.68, 0.16, d],
    [0.55, 0.62, a],
    [0.24, 0.7, d],
  ];
  return (
    <View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
      <LinearGradient colors={['#2E2A5C', '#4B3F8F']} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={StyleSheet.absoluteFill} />
      {stars.map(([x, y, v], i) => (
        <Animated.View
          key={i}
          style={[styles.star, { left: `${x * 100}%`, top: `${y * 100}%`, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }]}
        />
      ))}
      <Svg width={56} height={56} viewBox="0 0 56 56" style={styles.moon}>
        <Path d="M40 44a20 20 0 1 1-12-36 16 16 0 0 0 12 36z" fill="#FFE7A8" />
      </Svg>
    </View>
  );
}

function Pulse({ color }: { color: string }) {
  const v = useIdleLoop(800);
  return (
    <Animated.View
      style={[
        styles.pulse,
        { backgroundColor: color, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  flexTile: { flex: 1 },
  clip: { overflow: 'hidden' },
  sleep: { minHeight: 150, padding: space.lg, justifyContent: 'flex-end' },
  sleepText: { gap: 2 },
  big: { fontFamily: 'Nunito_800ExtraBold', fontSize: 32, lineHeight: 40, fontVariant: ['tabular-nums'] },
  feed: { minHeight: 112, padding: space.md, justifyContent: 'space-between' },
  feedHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  mid: { fontFamily: 'Nunito_800ExtraBold', fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  small: { minHeight: 64, alignItems: 'center', justifyContent: 'center', padding: space.sm },
  star: { position: 'absolute', width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF' },
  moon: { position: 'absolute', right: space.lg, top: space.md },
  pulse: { width: 9, height: 9, borderRadius: radius.pill },
});
