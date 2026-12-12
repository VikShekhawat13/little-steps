import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { TokenRing } from '@/components/looks/TokenRing';
import { Button, ChipGroup, ProgressRing, showToast, Text } from '@/components/ui';
import {
  INTENSITY_OPTIONS,
  SAFETY_LINE,
  SESSION_GOAL,
  TYPE_OPTIONS,
  typeEmoji,
  typeLabel,
  type Intensity,
  type MovementType,
} from '@/features/kicks/labels';
import {
  deleteSession,
  finishSession,
  getSessionMovements,
  logMovement,
  pauseSession,
  resumeSession,
  undoLastMovement,
  useActiveSession,
} from '@/features/kicks/repo';
import { activeDurationMs } from '@/features/kicks/stats';
import { confirm } from '@/lib/confirm';
import { formatDuration, formatStopwatch, formatTime } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { useNow } from '@/lib/useNow';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

function KeepAwake() {
  useKeepAwake('kick-session', { suppressDeactivateWarnings: true });
  return null;
}

const leave = () => goBackOr('/kicks');

export default function KickSessionScreen() {
  const { c, look } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Smaller tap target on short screens so everything fits without scrolling.
  const ring = Math.round(Math.max(200, Math.min(272, height * 0.33)));
  // The wreath of leaves or strokes needs a little more room than the plain ring.
  const button = Math.round(look === 'classic' ? ring - 54 : ring * 0.68);
  const { data, loading } = useActiveSession();
  const session = data?.session ?? null;
  const movements = data?.movements ?? [];
  const paused = !!session?.paused_at;
  const now = useNow(1000, !!session && !paused);
  const [type, setType] = useState<MovementType | null>(null);
  const [intensity, setIntensity] = useState<Intensity | null>(null);

  useTour(
    'kick-session',
    [
      {
        target: 'session.tap',
        icon: 'hand-left',
        title: 'Tap for every movement',
        body: 'Each tap saves the exact time with a little buzz. The ring fills as you get to 10, but you can keep going.',
      },
      {
        target: 'session.chips',
        icon: 'options',
        title: 'Add how it felt (optional)',
        body: 'Pick a type or strength before you tap and it’s saved with each movement. Tap a chip again to clear it.',
      },
      {
        target: 'session.controls',
        icon: 'pause-circle',
        title: 'Pause, undo, finish',
        body: 'Pause if you get interrupted. Undo removes the last tap. Finish saves the session, and you can add notes after.',
      },
    ],
    !!session
  );

  if (!session) {
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: c.bg, padding: space.xl, gap: space.lg }]}>
        {loading ? null : (
          <>
            <Text variant="title" align="center">
              No session running
            </Text>
            <Button label="Back to Kicks" icon="arrow-back" onPress={leave} />
          </>
        )}
      </View>
    );
  }

  const count = movements.length;
  const last = movements[count - 1];
  const elapsed = activeDurationMs(session, now);

  const onTap = async () => {
    if (paused) {
      haptic.warning();
      showToast('Paused. Tap Resume to keep counting', 'pause');
      return;
    }
    void haptic.strong();
    await logMovement({ sessionId: session.id, type, intensity });
    // Count from the database: several quick taps can land before the screen re-renders.
    const total = (await getSessionMovements(session.id)).length;
    if (total === SESSION_GOAL) {
      haptic.success();
      showToast(`${SESSION_GOAL} movements in ${formatDuration(activeDurationMs(session))}`, 'trophy');
    }
  };

  const onUndo = async () => {
    if (await undoLastMovement(session.id)) {
      haptic.tap();
      showToast('Last movement removed', 'arrow-undo');
    }
  };

  const onFinish = async () => {
    if (count === 0) {
      const discard = await confirm({
        title: 'No movements counted',
        message: 'Discard this session? Nothing will be saved.',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep counting',
        destructive: true,
      });
      if (discard) {
        await deleteSession(session.id);
        leave();
      }
      return;
    }
    await finishSession(session);
    haptic.success();
    router.replace({ pathname: '/kick/[id]', params: { id: session.id, done: '1' } });
  };

  return (
    <View style={[styles.fill, { backgroundColor: c.bg }]}>
      <KeepAwake />
      <LinearGradient
        colors={c.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + space.md }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Minimise. The session keeps running."
          hitSlop={12}
          onPress={leave}
          style={[styles.headerBtn, { backgroundColor: c.heroChip }]}
        >
          <Ionicons name="chevron-down" size={26} color={c.onHero} />
        </Pressable>
        <View style={styles.headerMid}>
          <Text variant="label" tone="onHero" style={styles.dim}>
            {paused ? 'PAUSED' : 'COUNTING'}
          </Text>
          <Text variant="title" tone="onHero" accessibilityLabel={`Counting time ${formatDuration(elapsed)}`}>
            {formatStopwatch(elapsed)}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={paused ? 'Resume counting' : 'Pause counting'}
          hitSlop={12}
          onPress={() => {
            haptic.tap();
            void (paused ? resumeSession(session) : pauseSession(session));
          }}
          style={[styles.headerBtn, { backgroundColor: c.heroChip }]}
        >
          <Ionicons name={paused ? 'play' : 'pause'} size={24} color={c.onHero} />
        </Pressable>
      </LinearGradient>

      <View style={styles.body}>
        <CoachTarget id="session.tap" style={styles.center}>
          <CountingRing size={ring} count={count}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Count a movement. ${count} so far.`}
              accessibilityHint={paused ? 'Counting is paused' : undefined}
              onPress={() => void onTap()}
              style={({ pressed }) => [
                styles.tap,
                { width: button, height: button, borderRadius: button / 2, shadowColor: c.primary },
                { backgroundColor: paused ? c.surfaceAlt : c.primary, transform: [{ scale: pressed ? 0.94 : 1 }] },
                Platform.OS !== 'web' && !paused && styles.tapShadow,
              ]}
            >
              <Text style={[styles.count, { color: paused ? c.textMuted : c.textOnPrimary }]}>{count}</Text>
              <Text variant="bodyStrong" style={{ color: paused ? c.textMuted : c.textOnPrimary }}>
                {paused ? 'Paused' : count === 0 ? 'Tap when baby moves' : 'Tap again'}
              </Text>
            </Pressable>
          </CountingRing>
          <Text variant="small" tone="muted" align="center">
            {count >= SESSION_GOAL
              ? `You reached ${SESSION_GOAL}. Keep counting or tap Finish.`
              : `${SESSION_GOAL - count} more to reach ${SESSION_GOAL}`}
          </Text>
        </CoachTarget>

        <View style={[styles.lastRow, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text variant="small" tone="muted" style={styles.flex}>
            {last
              ? `Last: ${typeEmoji(last.type)} ${typeLabel(last.type) ?? 'Movement'} at ${formatTime(last.at)}`
              : 'Your first movement will show here'}
          </Text>
          <Button label="Undo" icon="arrow-undo" variant="ghost" size="md" disabled={!last} onPress={() => void onUndo()} />
        </View>

        <CoachTarget id="session.chips" style={styles.chips}>
          <ChipGroup label="Type (optional)" options={TYPE_OPTIONS} value={type} onChange={setType} compact />
          <ChipGroup label="Strength (optional)" options={INTENSITY_OPTIONS} value={intensity} onChange={setIntensity} compact />
        </CoachTarget>
      </View>

      <CoachTarget
        id="session.controls"
        style={[styles.footer, { paddingBottom: insets.bottom + space.md, borderTopColor: c.border }]}
      >
        <View style={styles.footerRow}>
          <Button
            label={paused ? 'Resume' : 'Pause'}
            icon={paused ? 'play' : 'pause'}
            variant="secondary"
            onPress={() => void (paused ? resumeSession(session) : pauseSession(session))}
            style={styles.flex}
          />
          <Button label="Finish" icon="checkmark" onPress={() => void onFinish()} style={styles.flex} />
        </View>
        <Text variant="small" tone="muted" align="center">
          {SAFETY_LINE}
        </Text>
      </CoachTarget>
    </View>
  );
}

function CountingRing({ size, count, children }: { size: number; count: number; children: ReactNode }) {
  const { c, look } = useTheme();
  if (look !== 'classic') {
    return (
      <TokenRing size={size} count={count} goal={SESSION_GOAL}>
        {children}
      </TokenRing>
    );
  }
  return (
    <ProgressRing size={size} stroke={14} progress={count / SESSION_GOAL} trackColor={c.surfaceAlt} colors={[c.gradient[0], c.gradient[2]]}>
      {children}
    </ProgressRing>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: space.md },
  dim: { opacity: 0.9 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMid: { flex: 1, alignItems: 'center' },
  body: { flex: 1, paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.lg, justifyContent: 'space-evenly' },
  tap: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  tapShadow: {
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  count: { fontFamily: 'Nunito_800ExtraBold', fontSize: 72, lineHeight: 80 },
  lastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    paddingVertical: space.xs,
  },
  chips: { gap: space.md },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  footerRow: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
