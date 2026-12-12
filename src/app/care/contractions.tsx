import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { CoachTarget, HelpTip, useTour } from '@/components/coachmarks/Coachmarks';
import { Button, Card, EmptyState, Screen, showToast, Text } from '@/components/ui';
import { deleteContraction, toggleContraction, useContractions } from '@/features/contractions/repo';
import { lastHour, withTimes } from '@/features/contractions/stats';
import { SafetyNote } from '@/features/kicks/components';
import { confirm } from '@/lib/confirm';
import { dayOf, formatDuration, formatStopwatch, formatTime, relativeDay } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useNow } from '@/lib/useNow';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

function KeepAwake() {
  useKeepAwake('contraction', { suppressDeactivateWarnings: true });
  return null;
}

export default function Contractions() {
  const { c } = useTheme();
  const { data } = useContractions();
  const now = useNow(1000);
  const [shown, setShown] = useState(20);
  const [busy, setBusy] = useState(false);
  const list = withTimes(data ?? []);
  const running = list.find((x) => !x.ended_at);
  const hour = lastHour(list, now);
  const latest = list[0];

  useTour('contractions', [
    {
      target: 'contractions.button',
      icon: 'timer',
      title: 'One big button',
      body: 'Tap when a contraction starts and tap again when it ends. Your partner can do it for you.',
    },
    {
      target: 'contractions.hour',
      icon: 'time',
      title: 'What to tell the hospital',
      body: 'How long they last and how far apart they are, worked out for you. Read it out when you call.',
    },
  ]);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      void haptic.strong();
      await toggleContraction();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    const ok = await confirm({
      title: 'Delete this contraction?',
      message: 'Use this if it was tapped by mistake.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteContraction(id);
    showToast('Contraction deleted', 'trash');
  };

  return (
    <Screen noTopInset>
      {running ? <KeepAwake /> : null}
      <CoachTarget id="contractions.button" style={styles.center}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={running ? 'Contraction ended' : 'Contraction started'}
          onPress={() => void toggle()}
          style={({ pressed }) => [
            styles.tap,
            { backgroundColor: running ? c.secondary : c.primary, shadowColor: c.primary, transform: [{ scale: pressed ? 0.95 : 1 }] },
            Platform.OS !== 'web' && styles.tapShadow,
          ]}
        >
          <Ionicons name={running ? 'stop' : 'play'} size={34} color={c.textOnPrimary} />
          {running ? (
            <Text style={[styles.time, { color: c.textOnPrimary }]}>{formatStopwatch(now - Date.parse(running.started_at))}</Text>
          ) : null}
          <Text variant="heading" align="center" style={{ color: c.textOnPrimary }}>
            {running ? 'Tap when it ends' : 'Tap when it starts'}
          </Text>
        </Pressable>
        <Text variant="small" tone="muted" align="center">
          {running
            ? 'Breathe slowly. The timer keeps going, even if you leave this screen.'
            : latest
              ? `Last one started ${formatDuration(now - Date.parse(latest.started_at))} ago`
              : 'Ready when you are'}
        </Text>
      </CoachTarget>

      <View style={styles.head}>
        <Text variant="heading" style={styles.flex}>
          Last hour
        </Text>
        <HelpTip
          id="contractions.apart"
          title="How these are worked out"
          body="“Apart” is counted from the start of one contraction to the start of the next. After a break of more than 2 hours, counting starts again. It only shows what you timed."
        />
      </View>
      <CoachTarget id="contractions.hour">
        <Card style={styles.stats}>
          <Stat value={`${hour.count}`} label="timed" />
          <Stat value={hour.lastedMs == null ? '–' : formatDuration(hour.lastedMs)} label="average length" />
          <Stat value={hour.apartMs == null ? '–' : formatDuration(hour.apartMs)} label="average apart" />
        </Card>
      </CoachTarget>

      <SafetyNote text="Little Steps can’t tell you when to go to hospital. Follow the plan you made with your doctor. Call the hospital straight away if you are bleeding, your waters break, baby moves less, or you are worried." />

      <Text variant="heading">History</Text>
      {list.length ? (
        <Card style={styles.list}>
          {list.slice(0, shown).map((x, i) => (
            <View key={x.id} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
              <View style={styles.flex}>
                <Text variant="bodyStrong">
                  {relativeDay(dayOf(x.started_at))}, {formatTime(x.started_at)}
                </Text>
                <Text variant="small" tone="muted">
                  {x.lastedMs == null ? 'Running now' : `Lasted ${formatDuration(x.lastedMs)}`}
                  {x.sincePreviousMs == null ? '' : ` · ${formatDuration(x.sincePreviousMs)} after the one before`}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete contraction at ${formatTime(x.started_at)}`}
                hitSlop={8}
                onPress={() => void remove(x.id)}
                style={styles.delete}
              >
                <Ionicons name="trash-outline" size={20} color={c.textMuted} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : (
        <EmptyState icon="timer-outline" title="Nothing timed yet" body="Each contraction you time is listed here with its length and spacing." />
      )}
      {list.length > shown ? <Button label="Show more" variant="ghost" size="md" onPress={() => setShown((n) => n + 40)} /> : null}
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.flex}>
      <Text variant="heading" align="center">
        {value}
      </Text>
      <Text variant="small" tone="muted" align="center">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.md, paddingVertical: space.md },
  tap: { width: 220, height: 220, borderRadius: 110, alignItems: 'center', justifyContent: 'center', gap: space.xs, padding: space.lg },
  tapShadow: { shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  time: { fontFamily: 'Nunito_800ExtraBold', fontSize: 48, lineHeight: 56 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: -space.sm },
  stats: { flexDirection: 'row', gap: space.sm },
  list: { paddingVertical: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md },
  delete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
