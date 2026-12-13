import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';

import { Burst, useReducedMotion } from '@/components/looks/motion';
import { Button, Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { answerForDrag, SWIPE, type Answer, type BabyName } from './names';

/** Paper colours of the cards, the same in every look: [paper, ink]. */
const PAPER = [
  ['#FBEAF0', '#72243E'],
  ['#E1F5EE', '#085041'],
  ['#FAEEDA', '#633806'],
  ['#EEEDFE', '#3C3489'],
] as const;
const paperOf = (id: string) => PAPER[[...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % PAPER.length];

const FLY_MS = 260;
type DeckProps = {
  deck: BabyName[];
  /** Who suggested the name, in words. */
  from: (row: BabyName) => string;
  onAnswer: (row: BabyName, answer: Answer) => void;
};

/** A small pile of cards. The top one can be swiped or answered with the buttons. */
export function NameDeck({ deck, from, onAnswer }: DeckProps) {
  const [left, setLeft] = useState<{ answer: Answer; n: number }>({ answer: 'love', n: 0 });
  const top = deck[0];
  return (
    <View>
      {top ? (
        <TopCard
          key={top.id}
          row={top}
          behind={deck.slice(1, 3)}
          from={from(top)}
          onLeave={(answer) => setLeft((s) => ({ answer, n: s.n + 1 }))}
          onAnswer={(answer) => onAnswer(top, answer)}
        />
      ) : null}
      {left.n ? <Farewell key={left.n} answer={left.answer} /> : null}
    </View>
  );
}

function TopCard({
  row,
  behind,
  from,
  onLeave,
  onAnswer,
}: {
  row: BabyName;
  behind: BabyName[];
  from: string;
  onLeave: (answer: Answer) => void;
  onAnswer: (answer: Answer) => void;
}) {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [pos] = useState(() => new Animated.ValueXY());
  const [fade] = useState(() => new Animated.Value(1));
  const [leaving, setLeaving] = useState(false);

  const leave = (answer: Answer) => {
    if (leaving) return;
    setLeaving(true);
    if (answer === 'love') haptic.strong();
    else haptic.tap();
    onLeave(answer);
    const to = answer === 'love' ? { x: width, y: -40 } : answer === 'no' ? { x: -width, y: -80 } : { x: 0, y: -260 };
    if (!reduced) Animated.timing(pos, { toValue: to, duration: FLY_MS, easing: Easing.in(Easing.quad), useNativeDriver: false }).start();
    Animated.timing(fade, { toValue: 0, duration: FLY_MS, useNativeDriver: false }).start();
    // Saved on a timer and not when the animation ends, so an answer is never lost to a skipped animation.
    setTimeout(() => onAnswer(answer), reduced ? 0 : FLY_MS);
  };

  // Plain responder events: the card takes the touch at once, so the page under it doesn't scroll away.
  const start = useRef({ x: 0, y: 0 });
  const dragged = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX - start.current.x, y: e.nativeEvent.pageY - start.current.y });
  const drag = {
    onStartShouldSetResponder: () => !leaving,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const d = dragged(e);
      pos.setValue({ x: d.x, y: Math.min(d.y, 24) });
    },
    onResponderRelease: (e: GestureResponderEvent) => {
      const d = dragged(e);
      const answer = answerForDrag(d.x, d.y);
      if (answer) leave(answer);
      else Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
    },
    onResponderTerminate: () => pos.setValue({ x: 0, y: 0 }),
  };

  const rotate = pos.x.interpolate({ inputRange: [-200, 0, 200], outputRange: ['-14deg', '0deg', '14deg'] });
  const stamp = (axis: Animated.Value, to: number) =>
    axis.interpolate({ inputRange: to > 0 ? [0, to] : [to, 0], outputRange: to > 0 ? [0, 1] : [1, 0], extrapolate: 'clamp' });

  return (
    <View style={styles.wrap}>
      <View style={styles.pile}>
        {[...behind].reverse().map((b, i) => {
          const depth = behind.length - i;
          return (
            <View
              key={b.id}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
              style={[
                styles.card,
                { backgroundColor: paperOf(b.id)[0], transform: [{ translateY: depth * 9 }, { rotate: `${depth % 2 ? 2.5 : -2.5}deg` }, { scale: 1 - depth * 0.03 }] },
              ]}
            />
          );
        })}
        <Animated.View
          {...drag}
          accessible
          accessibilityLabel={`${row.name}. Suggested by ${from}. ${row.reason ?? ''}`}
          style={[
            styles.card,
            styles.grab,
            { backgroundColor: paperOf(row.id)[0], opacity: fade, transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] },
          ]}
        >
          <Face row={row} from={from} />
          <Stamp style={styles.stampLeft} opacity={stamp(pos.x, SWIPE)} label="Love it" color="#B3315A" tilt="-12deg" />
          <Stamp style={styles.stampRight} opacity={stamp(pos.x, -SWIPE)} label="Not for me" color="#5B6685" tilt="12deg" />
          <Stamp style={styles.stampBottom} opacity={stamp(pos.y, -SWIPE)} label="Maybe" color="#2A6E93" tilt="0deg" />
        </Animated.View>
      </View>
      <View style={styles.buttons}>
        <AnswerButton icon="paper-plane" label="Not for me" onPress={() => leave('no')} disabled={leaving} />
        <AnswerButton icon="cloud" label="Maybe" onPress={() => leave('maybe')} disabled={leaving} />
        <AnswerButton icon="heart" label="Love it" onPress={() => leave('love')} disabled={leaving} big />
      </View>
    </View>
  );
}

function Face({ row, from }: { row: BabyName; from: string }) {
  const ink = paperOf(row.id)[1];
  return (
    <View style={styles.face}>
      <Text variant="small" style={{ color: ink }}>
        Suggested by {from}
      </Text>
      <Text variant="display" align="center" adjustsFontSizeToFit numberOfLines={2} style={[styles.name, { color: ink }]}>
        {row.name}
      </Text>
      {row.reason ? (
        <Text align="center" numberOfLines={4} style={{ color: ink }}>
          “{row.reason}”
        </Text>
      ) : null}
    </View>
  );
}

function Stamp({ label, color, tilt, opacity, style }: { label: string; color: string; tilt: string; opacity: Animated.AnimatedInterpolation<number>; style: object }) {
  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.stamp, style, { borderColor: color, opacity, transform: [{ rotate: tilt }] }]}
    >
      <Text variant="bodyStrong" style={{ color }}>
        {label}
      </Text>
    </Animated.View>
  );
}

function AnswerButton({ icon, label, onPress, disabled, big }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; disabled: boolean; big?: boolean }) {
  const { c, groups } = useTheme();
  const size = big ? 68 : 60;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.answer, pressed && { transform: [{ scale: 0.92 }] }]}
    >
      <View
        style={[
          styles.round,
          { width: size, height: size, backgroundColor: big ? c.primary : c.surface, borderColor: big ? c.primary : c.border },
        ]}
      >
        <Ionicons name={icon} size={big ? 30 : 24} color={big ? c.textOnPrimary : icon === 'cloud' ? groups.health.strong : c.textMuted} />
      </View>
      <Text variant="small">{label}</Text>
    </Pressable>
  );
}

/** A maybe drifts off as a cloud, a no leaves as a paper plane. A match has its own card, so love shows nothing here. */
function Farewell({ answer }: { answer: Answer }) {
  const { c, groups } = useTheme();
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  const [gone, setGone] = useState(false);
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    const t = setTimeout(() => setGone(true), 1150);
    return () => clearTimeout(t);
  }, [v]);
  if (answer === 'love' || reduced || gone) return null;
  const cloud = answer === 'maybe';
  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        styles.farewell,
        {
          opacity: v.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: v.interpolate({ inputRange: [0, 1], outputRange: cloud ? [0, 30] : [20, -190] }) },
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: cloud ? [0, -90] : [10, -110] }) },
            { scaleX: cloud ? 1 : -1 },
          ],
        },
      ]}
    >
      <Ionicons name={cloud ? 'cloud' : 'paper-plane'} size={52} color={cloud ? groups.health.strong : c.textMuted} />
    </Animated.View>
  );
}

const CONFETTI = ['#E0607E', '#F2A93B', '#2FAE8F', '#7C6CF2', '#378ADD'];

/** Two hearts meet when both parents love a name. */
export function MatchCard({ names, onDone }: { names: string[]; onDone: () => void }) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (reduced) v.setValue(1);
    else Animated.spring(v, { toValue: 1, friction: 5, tension: 60, useNativeDriver: false }).start();
    const t = setTimeout(() => {
      haptic.success();
      setBurst(1);
    }, 320);
    return () => clearTimeout(t);
  }, [v, reduced]);

  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return (
    <View style={[styles.match, { backgroundColor: c.primarySoft }]} accessibilityLiveRegion="polite">
      <View style={styles.hearts}>
        <Animated.View style={[styles.heart, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-110, -13] }) }, { rotate: '-12deg' }] }]}>
          <Ionicons name="heart" size={72} color={c.primary} />
        </Animated.View>
        <Animated.View style={[styles.heart, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [110, 13] }) }, { rotate: '12deg' }] }]}>
          <Ionicons name="heart" size={72} color={c.secondary} style={styles.second} />
        </Animated.View>
        <Burst trigger={burst} count={18} distance={130} render={(i) => <View style={[styles.confetti, { backgroundColor: CONFETTI[i % CONFETTI.length] }]} />} />
      </View>
      <Text variant="title" align="center">
        You both love {list}
      </Text>
      <Text tone="muted" align="center">
        {names.length > 1 ? 'They are on your list now.' : 'It’s on your list now.'}
      </Text>
      <Button label="Lovely" icon="heart" onPress={onDone} style={styles.stretch} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xl },
  pile: { height: 264, marginHorizontal: space.sm },
  card: { ...StyleSheet.absoluteFill, borderRadius: radius.lg, padding: space.xl },
  grab: {
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
    userSelect: 'none',
  },
  face: { alignItems: 'center', gap: space.md },
  name: { fontSize: 40, lineHeight: 48 },
  stamp: { position: 'absolute', borderWidth: 2.5, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.xs, backgroundColor: '#FFFFFF' },
  stampLeft: { top: space.lg, left: space.lg },
  stampRight: { top: space.lg, right: space.lg },
  stampBottom: { bottom: space.lg, alignSelf: 'center' },
  buttons: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: space.xxl },
  answer: { alignItems: 'center', gap: space.xs, minWidth: 72 },
  round: { borderRadius: 999, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  farewell: { position: 'absolute', top: 90, alignSelf: 'center', pointerEvents: 'none' },
  match: { borderRadius: radius.lg, padding: space.xl, gap: space.md, alignItems: 'center', overflow: 'hidden' },
  hearts: { height: 120, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  heart: { position: 'absolute' },
  second: { opacity: 0.85 },
  confetti: { width: 10, height: 10, borderRadius: 3 },
  stretch: { alignSelf: 'stretch' },
});
