import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useReducedMotion } from '@/components/looks/motion';
import { Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { MOODS, type MoodValue } from './repo';

/** Weather and shapes for the five answers. Pictures only: the answers and what is saved stay the same. */

const SKY: Record<MoodValue, { colors: [string, string]; ink: string; line: string }> = {
  '5': { colors: ['#FFD58A', '#FFB38A'], ink: '#5A3608', line: 'Bright today' },
  '4': { colors: ['#9FD3F5', '#CBE7F7'], ink: '#143F58', line: 'Mostly clear' },
  '3': { colors: ['#C9D3DC', '#E3E8EC'], ink: '#26303C', line: 'A bit grey' },
  '2': { colors: ['#8FA1B5', '#B7C3CF'], ink: '#152030', line: 'Some rain' },
  '1': { colors: ['#4F5B77', '#76839C'], ink: '#FFFFFF', line: 'Stormy. That is allowed.' },
};
const NEUTRAL = { colors: ['#EDE6F3', '#F6F1F8'] as [string, string], ink: '#2B1F2E' };
const labelOf = (v: MoodValue) => MOODS.find((m) => m.value === v)!.label;
const CLOUD = 'M8 27h18a6 6 0 0 0 0-12 8 8 0 0 0-15-2A6.5 6.5 0 0 0 8 27z';

/** A small sky: sun, sun and cloud, cloud, rain, or a storm. */
export function MoodSky({ value, size = 34 }: { value: MoodValue; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 34 36">
      {value === '5' ? <Circle cx={17} cy={16} r={9} fill="#F6B73C" /> : null}
      {value === '4' ? <Circle cx={12} cy={12} r={7} fill="#F6B73C" /> : null}
      {value !== '5' ? <Path d={CLOUD} fill={{ '4': '#FFFFFF', '3': '#C7CED6', '2': '#9AA6B4', '1': '#6F7B92' }[value]} stroke={value === '4' ? '#C9DDEA' : 'none'} /> : null}
      {value === '2' ? <Path d="M12 30l-1 4M18 30l-1 4M24 30l-1 4" stroke="#5F8FCB" strokeWidth={2} strokeLinecap="round" /> : null}
      {value === '1' ? <Path d="M18 28l-3 4h4l-3 4" stroke="#F6B73C" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
    </Svg>
  );
}

/** "Inner weather": the sky at the top changes slowly to the one picked below. */
export function WeatherPicker({ value, onChange, label }: { value: MoodValue | null; onChange: (v: MoodValue | null) => void; label: string }) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const [prev, setPrev] = useState(value);
  const [shown, setShown] = useState(value);
  const [fade] = useState(() => new Animated.Value(1));

  // A new pick fades in over the sky before it.
  if (value !== shown) {
    setPrev(shown);
    setShown(value);
  }
  useEffect(() => {
    if (reduced) return fade.setValue(1);
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 900, useNativeDriver: true }).start();
  }, [shown, reduced, fade]);

  const sky = shown ? SKY[shown] : NEUTRAL;
  return (
    <View style={styles.gap}>
      <View style={[styles.band, { borderRadius: radius.md }]}>
        <LinearGradient colors={(prev ? SKY[prev] : NEUTRAL).colors} style={StyleSheet.absoluteFill} />
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
          <LinearGradient colors={sky.colors} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Text variant="title" style={{ color: sky.ink }}>
          {shown ? labelOf(shown) : 'What’s the weather inside?'}
        </Text>
        <Text variant="bodyStrong" style={{ color: sky.ink }}>
          {shown ? SKY[shown].line : 'Tap the sky that fits today'}
        </Text>
      </View>
      <Text variant="bodyStrong">{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.skies}>
        {MOODS.map((m) => {
          const on = value === m.value;
          return (
            <Pressable
              key={m.value}
              accessibilityRole="radio"
              accessibilityLabel={m.label}
              accessibilityState={{ selected: on, checked: on }}
              onPress={() => {
                void haptic.tap();
                onChange(on ? null : m.value);
              }}
              style={[styles.sky, { borderColor: on ? c.secondary : c.border, backgroundColor: on ? c.secondarySoft : c.surface }]}
            >
              <MoodSky value={m.value} />
              <Text variant="small" align="center" numberOfLines={2} style={styles.skyLabel}>
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// From Really hard (1) to Great (5): corners as a share of the size, colour and size.
const STEPS = [1, 2, 3, 4, 5];
const CORNERS = [
  [0.68, 0.6, 0.48, 0.5, 0.5],
  [0.26, 0.3, 0.38, 0.52, 0.5],
  [0.6, 0.56, 0.5, 0.46, 0.5],
  [0.3, 0.36, 0.42, 0.5, 0.5],
];
const FILL = ['#7D87B8', '#9FA9D6', '#C9B8E6', '#F7A9B8', '#FFC58A'];
const SCALE = [0.85, 0.9, 0.95, 1, 1.05];

/** "A soft shape": one slider, and a shape that turns round and warm toward Great, heavier and cooler toward Really hard. */
export function ShapePicker({ value, onChange, label }: { value: MoodValue | null; onChange: (v: MoodValue | null) => void; label: string }) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const size = 160;
  const [pos] = useState(() => new Animated.Value(value ? Number(value) : 3));
  const [track, setTrack] = useState(0);

  useEffect(() => {
    const to = value ? Number(value) : 3;
    if (reduced) return pos.setValue(to);
    Animated.timing(pos, { toValue: to, duration: 700, useNativeDriver: false }).start();
  }, [value, reduced, pos]);

  const pick = (n: number) => {
    const v = String(Math.min(5, Math.max(1, n))) as MoodValue;
    if (v !== value) {
      void haptic.tap();
      onChange(v);
    }
  };
  const at = (x: number) => pick(Math.round(1 + (x / Math.max(1, track)) * 4));
  const n = value ? Number(value) : null;
  const corner = (i: number) => pos.interpolate({ inputRange: STEPS, outputRange: CORNERS[i].map((x) => x * size) });

  return (
    <View style={[styles.gap, styles.middle]}>
      <View style={styles.shapeBox} importantForAccessibility="no-hide-descendants">
        <Animated.View
          style={{
            width: size,
            height: size,
            borderTopLeftRadius: corner(0),
            borderTopRightRadius: corner(1),
            borderBottomRightRadius: corner(2),
            borderBottomLeftRadius: corner(3),
            backgroundColor: value ? pos.interpolate({ inputRange: STEPS, outputRange: FILL }) : c.surfaceAlt,
            transform: [{ scale: pos.interpolate({ inputRange: STEPS, outputRange: SCALE }) }],
          }}
        />
      </View>
      <Text variant="title">{value ? labelOf(value) : 'How are you, really?'}</Text>
      <Text variant="bodyStrong" style={styles.self}>
        {label}
      </Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: value ? labelOf(value) : 'Not chosen' }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => pick((n ?? 3) + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        onLayout={(e: LayoutChangeEvent) => setTrack(e.nativeEvent.layout.width)}
        style={styles.track}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => at(e.nativeEvent.locationX)}
        onResponderMove={(e) => at(e.nativeEvent.locationX)}
        // Keep the finger on the slider while the page around it could scroll.
        onResponderTerminationRequest={() => false}
      >
        <View pointerEvents="none" style={[styles.rail, { backgroundColor: c.surfaceAlt }]} />
        {STEPS.map((s) => (
          <View
            key={s}
            pointerEvents="none"
            style={[
              styles.stop,
              { left: `${((s - 1) / 4) * 100}%`, backgroundColor: n === s ? c.secondary : c.surface, borderColor: n === s ? c.secondary : c.border },
              n === s && styles.knob,
            ]}
          />
        ))}
      </View>
      <View style={[styles.ends, styles.self]}>
        <Text variant="small" tone="muted">
          Really hard
        </Text>
        <Text variant="small" tone="muted">
          Great
        </Text>
      </View>
    </View>
  );
}

/** The mark beside an earlier entry, in the style the parent chose. */
export function MoodMark({ mood, style }: { mood: number | null; style: 'standard' | 'other' }) {
  const { c } = useTheme();
  const v = MOODS.find((m) => m.value === String(mood))?.value;
  if (!v) return <Ionicons name="create-outline" size={28} color={c.textMuted} />;
  if (style === 'standard') return <MoodSky value={v} size={36} />;
  const i = Number(v) - 1;
  const s = 30;
  return (
    <View
      style={{
        width: s,
        height: s,
        borderTopLeftRadius: CORNERS[0][i] * s,
        borderTopRightRadius: CORNERS[1][i] * s,
        borderBottomRightRadius: CORNERS[2][i] * s,
        borderBottomLeftRadius: CORNERS[3][i] * s,
        backgroundColor: FILL[i],
      }}
    />
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.md },
  middle: { alignItems: 'center' },
  self: { alignSelf: 'stretch' },
  band: { minHeight: 120, padding: space.lg, justifyContent: 'flex-end', overflow: 'hidden', gap: 2 },
  skies: { flexDirection: 'row', gap: space.xs },
  sky: { flex: 1, minHeight: 84, borderWidth: 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  skyLabel: { fontSize: 12, lineHeight: 14 },
  shapeBox: { height: 190, alignItems: 'center', justifyContent: 'center' },
  track: { alignSelf: 'stretch', height: 44, justifyContent: 'center', marginHorizontal: space.md },
  rail: { height: 8, borderRadius: radius.pill },
  stop: { position: 'absolute', width: 18, height: 18, marginLeft: -9, borderRadius: 9, borderWidth: 2 },
  knob: { width: 30, height: 30, marginLeft: -15, borderRadius: 15 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
