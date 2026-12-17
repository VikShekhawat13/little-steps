import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type ComponentRef,
} from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Text } from '@/components/ui/Text';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/**
 * Onboarding tooltips ("coachmarks").
 * - Wrap any element in <CoachTarget id="…"> to make it pointable.
 * - Call useTour('screen-id', steps) on a screen: the first time the screen is opened,
 *   it dims the screen, spotlights each target and explains it. Seen tours are remembered
 *   and can be replayed from More → Show tips again.
 * - <HelpTip> is a small "?" that explains one thing on demand.
 */

type ViewRef = ComponentRef<typeof View>;

export type TourStep = { target?: string; title: string; body: string; icon?: keyof typeof Ionicons.glyphMap };

type Rect = { x: number; y: number; width: number; height: number };

type ActiveTour = { tourId: string | null; steps: TourStep[]; index: number };

type Ctx = {
  register: (id: string, ref: RefObject<ViewRef | null>) => void;
  unregister: (id: string) => void;
  start: (tourId: string | null, steps: TourStep[]) => void;
  /** Closes a tour whose screen has gone. It isn't marked as seen, so it comes back. */
  stop: (tourId: string) => void;
};

const CoachContext = createContext<Ctx | null>(null);

/** Kept in seenTips when the parent chose "Skip all tips". */
export const ALL_TIPS = '*';

function useCoach() {
  const ctx = useContext(CoachContext);
  if (!ctx) throw new Error('CoachmarkProvider missing');
  return ctx;
}

export function CoachmarkProvider({ children }: { children: ReactNode }) {
  const targets = useRef(new Map<string, RefObject<ViewRef | null>>());
  const [active, setActive] = useState<ActiveTour | null>(null);
  const markTipSeen = useSettings((s) => s.markTipSeen);

  const ctx = useMemo<Ctx>(
    () => ({
      register: (id, ref) => targets.current.set(id, ref),
      unregister: (id) => targets.current.delete(id),
      start: (tourId, steps) => setActive((cur) => cur ?? { tourId, steps, index: 0 }),
      stop: (tourId) => setActive((cur) => (cur?.tourId === tourId ? null : cur)),
    }),
    []
  );

  // Closing (the back button) ends this screen's tips; "Skip all tips" ends them on every screen,
  // until More → Show tips again.
  const finish = useCallback(
    (all: boolean) => {
      if (active?.tourId) void markTipSeen(active.tourId).then(() => (all ? markTipSeen(ALL_TIPS) : undefined));
      setActive(null);
    },
    [active, markTipSeen]
  );

  const next = useCallback(() => {
    haptic.tap();
    setActive((cur) => {
      if (!cur) return cur;
      if (cur.index + 1 >= cur.steps.length) {
        if (cur.tourId) void markTipSeen(cur.tourId);
        return null;
      }
      return { ...cur, index: cur.index + 1 };
    });
  }, [markTipSeen]);

  return (
    <CoachContext.Provider value={ctx}>
      {children}
      {active ? (
        <CoachOverlay
          key={`${active.tourId}-${active.index}`}
          step={active.steps[active.index]}
          index={active.index}
          total={active.steps.length}
          targets={targets}
          onNext={next}
          onSkip={() => finish(true)}
          onClose={() => finish(false)}
        />
      ) : null}
    </CoachContext.Provider>
  );
}

export function CoachTarget({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<ViewRef>(null);
  const { register, unregister } = useCoach();
  useEffect(() => {
    register(id, ref);
    return () => unregister(id);
  }, [id, register, unregister]);
  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}

/** Shows `steps` once per install, the first time the screen is focused. */
export function useTour(tourId: string, steps: TourStep[], enabled = true) {
  const { start, stop } = useCoach();
  const seen = useSettings((s) => s.seenTips.includes(tourId) || s.seenTips.includes(ALL_TIPS));
  const stepsRef = useRef(steps);
  useEffect(() => {
    stepsRef.current = steps;
  });

  useFocusEffect(
    useCallback(() => {
      if (!enabled || seen) return;
      const t = setTimeout(() => start(tourId, stepsRef.current), 700);
      return () => {
        clearTimeout(t);
        stop(tourId);
      };
    }, [enabled, seen, start, stop, tourId])
  );
}

/** A small "?" button that explains one thing when tapped. */
export function HelpTip({ id, title, body }: { id: string; title: string; body: string }) {
  const { c } = useTheme();
  const { start } = useCoach();
  const targetId = `help.${id}`;
  return (
    <CoachTarget id={targetId}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Help: ${title}`}
        hitSlop={12}
        onPress={() => {
          haptic.tap();
          start(null, [{ target: targetId, title, body, icon: 'help-circle' }]);
        }}
        style={[styles.help, { backgroundColor: c.secondarySoft }]}
      >
        <Ionicons name="help" size={16} color={c.secondary} />
      </Pressable>
    </CoachTarget>
  );
}

function CoachOverlay({
  step,
  index,
  total,
  targets,
  onNext,
  onSkip,
  onClose,
}: {
  step: TourStep;
  index: number;
  total: number;
  targets: RefObject<Map<string, RefObject<ViewRef | null>>>;
  onNext: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const { width: W, height: H } = useWindowDimensions();
  const [rect, setRect] = useState<Rect | null | undefined>(undefined);
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // Wait a frame so the target has its final layout, then measure it.
    const frame = requestAnimationFrame(() => {
      const node = step.target ? targets.current.get(step.target)?.current : null;
      if (!node) {
        setRect(null);
        return;
      }
      node.measureInWindow((x, y, width, height) => {
        // A target that is scrolled out of view gets a centred tip instead of an off-screen spotlight.
        const visible = width > 0 && height > 0 && y >= 0 && y + height <= H - 40;
        setRect(visible ? { x, y, width, height } : null);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [step.target, targets, H]);

  useEffect(() => {
    if (rect === undefined) return;
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [rect, fade]);

  if (rect === undefined) return null;

  const pad = 8;
  const hole = rect
    ? { x: rect.x - pad, y: rect.y - pad, w: rect.width + pad * 2, h: rect.height + pad * 2 }
    : null;
  const bubbleW = Math.min(W - space.lg * 2, 360);
  const below = hole ? hole.y + hole.h + 230 < H : true;
  const bubblePos: ViewStyle = hole
    ? below
      ? { top: hole.y + hole.h + 14 }
      : { bottom: H - hole.y + 14 }
    : { top: H / 2 - 110 };
  const bubbleLeft = hole ? Math.min(Math.max(space.lg, hole.x + hole.w / 2 - bubbleW / 2), W - bubbleW - space.lg) : (W - bubbleW) / 2;
  const last = index + 1 >= total;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onNext} accessibilityLabel="Next tip">
          {hole ? (
            <>
              <View style={[styles.dim, { backgroundColor: c.overlay, top: 0, left: 0, right: 0, height: Math.max(0, hole.y) }]} />
              <View style={[styles.dim, { backgroundColor: c.overlay, top: hole.y + hole.h, left: 0, right: 0, bottom: 0 }]} />
              <View style={[styles.dim, { backgroundColor: c.overlay, top: hole.y, left: 0, width: Math.max(0, hole.x), height: hole.h }]} />
              <View style={[styles.dim, { backgroundColor: c.overlay, top: hole.y, left: hole.x + hole.w, right: 0, height: hole.h }]} />
              <View
                pointerEvents="none"
                style={[styles.ring, { borderColor: c.primary, left: hole.x, top: hole.y, width: hole.w, height: hole.h }]}
              />
            </>
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} />
          )}
        </Pressable>

        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.bubble,
            bubblePos,
            {
              left: bubbleLeft,
              width: bubbleW,
              backgroundColor: c.surface,
              transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [below ? 12 : -12, 0] }) }],
            },
          ]}
        >
          <View style={styles.bubbleHead}>
            <View style={[styles.bubbleIcon, { backgroundColor: c.primarySoft }]}>
              <Ionicons name={step.icon ?? 'bulb'} size={18} color={c.primary} />
            </View>
            <Text variant="heading" style={styles.flex}>
              {step.title}
            </Text>
          </View>
          <Text variant="body" tone="muted">
            {step.body}
          </Text>
          <View style={styles.bubbleFoot}>
            {total > 1 ? (
              <View style={styles.dots} accessibilityLabel={`Tip ${index + 1} of ${total}`}>
                {Array.from({ length: total }, (_, i) => (
                  <View key={i} style={[styles.dot, { backgroundColor: i === index ? c.primary : c.border }]} />
                ))}
              </View>
            ) : (
              <View style={styles.flex} />
            )}
            {!last ? (
              <Pressable accessibilityRole="button" onPress={onSkip} hitSlop={10} style={styles.skip}>
                <Text variant="small" tone="muted">
                  Skip all tips
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={onNext}
              style={({ pressed }) => [styles.next, { backgroundColor: c.primary }, pressed && { opacity: 0.85 }]}
            >
              <Text variant="bodyStrong" tone="onPrimary">
                {last ? 'Got it' : 'Next'}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute' },
  ring: { position: 'absolute', borderWidth: 2.5, borderRadius: radius.md },
  bubble: {
    position: 'absolute',
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  bubbleHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bubbleIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  bubbleFoot: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  dots: { flex: 1, flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  skip: { paddingVertical: space.sm },
  next: { borderRadius: radius.pill, paddingHorizontal: space.xl, minHeight: 44, justifyContent: 'center' },
  flex: { flex: 1 },
  help: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
