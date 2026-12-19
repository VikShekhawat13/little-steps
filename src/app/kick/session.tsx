import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { Button, Card, ChipGroup, showToast, Text } from '@/components/ui';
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
  keepSession,
  logMovement,
  pauseSession,
  resumeSession,
  undoLastMovement,
  useActiveSession,
} from '@/features/kicks/repo';
import { holdWhileCounting } from '@/features/kicks/idle';
import { KickSteps } from '@/features/kicks/KickSteps';
import { KickWater } from '@/features/kicks/KickWater';
import { activeDurationMs, IDLE_MS, lastActivityMs } from '@/features/kicks/stats';
import { useScreenStyle } from '@/features/settings/useScreenStyle';
import { askSave, confirm } from '@/lib/confirm';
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
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const style = useScreenStyle('kicks');
  // Smaller tap target on short screens so everything fits without scrolling.
  const circle = Math.round(Math.max(190, Math.min(256, height * 0.31)));
  const { data, loading } = useActiveSession();
  const session = data?.session ?? null;
  const movements = data?.movements ?? [];
  const paused = !!session?.paused_at;
  const now = useNow(1000, !!session && !paused);
  const [type, setType] = useState<MovementType | null>(null);
  const [intensity, setIntensity] = useState<Intensity | null>(null);
  // The session this screen was counting, to say what happened when it ended by itself.
  const [counted, setCounted] = useState<string | null>(null);
  if (session && session.id !== counted) setCounted(session.id);
  useEffect(() => holdWhileCounting(), []);

  useTour(
    'kick-session',
    [
      {
        target: 'session.tap',
        icon: 'hand-left',
        title: 'Tap for every movement',
        body:
          style === 'standard'
            ? 'Tap anywhere here. Each tap saves the exact time with a little buzz and leaves a footprint on the way to 10. You can keep going.'
            : 'Each tap saves the exact time with a little buzz. The dots fill as you get to 10, but you can keep going.',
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
              {counted ? 'This session ended' : 'No session running'}
            </Text>
            {counted ? (
              <>
                <Text tone="muted" align="center">
                  There was nothing to count for 15 minutes, so it was saved up to your last tap.
                </Text>
                <Button label="See it or continue" icon="footsteps" onPress={() => router.replace({ pathname: '/kick/[id]', params: { id: counted } })} />
              </>
            ) : null}
            <Button label="Back to Kicks" icon="arrow-back" variant={counted ? 'ghost' : 'primary'} onPress={leave} />
          </>
        )}
      </View>
    );
  }

  const count = movements.length;
  const last = movements[count - 1];
  const elapsed = activeDurationMs(session, now);
  const quiet = !paused && now - lastActivityMs(session, movements.map((m) => m.at)) >= IDLE_MS;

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
    const answer = await askSave({
      title: count ? `Finish with ${count} movement${count === 1 ? '' : 's'}?` : 'No movements counted yet',
      message: count ? 'Save keeps this session. Discard deletes it. Cancel goes back to counting.' : 'Save keeps the time you counted. Discard deletes it. Cancel goes back to counting.',
    });
    if (!answer) return;
    if (answer === 'discard') {
      // A few taps are worth a second question; an empty session isn't.
      if (
        count &&
        !(await confirm({
          title: 'Delete what you counted?',
          message: `This session and its ${count} movement${count === 1 ? '' : 's'} are deleted.`,
          confirmLabel: 'Delete',
          destructive: true,
        }))
      )
        return;
      await deleteSession(session.id);
      leave();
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
        <CoachTarget id="session.tap" style={style === 'standard' ? styles.flex : styles.center}>
          {style === 'standard' ? (
            <KickSteps count={count} goal={SESSION_GOAL} paused={paused} onTap={() => void onTap()} />
          ) : (
            <KickWater size={circle} count={count} goal={SESSION_GOAL} paused={paused} onTap={() => void onTap()} />
          )}
        </CoachTarget>

        {quiet ? (
          <Card tone="secondary" style={styles.quiet} accessibilityLiveRegion="polite">
            <Text variant="bodyStrong">Still counting?</Text>
            <Text variant="small" tone="muted">
              Nothing for 15 minutes. In 5 more, this session ends by itself and is kept.
            </Text>
            <Button label="Yes, still counting" icon="checkmark" size="md" onPress={() => void keepSession(session.id)} />
          </Card>
        ) : (
          <>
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
          </>
        )}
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
  quiet: { gap: space.sm },
  chips: { gap: space.md },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  footerRow: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
