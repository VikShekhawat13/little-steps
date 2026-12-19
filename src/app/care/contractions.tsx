import { useKeepAwake } from 'expo-keep-awake';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, HelpTip, useTour } from '@/components/coachmarks/Coachmarks';
import { Button, Card, EmptyState, Screen, showToast, Text } from '@/components/ui';
import { BreathButton, ContractionRow, HourHills, WideButton } from '@/features/contractions/components';
import { deleteContraction, setContractionLength, toggleContraction, useContractions } from '@/features/contractions/repo';
import { FORGOTTEN_MS, lastHour, withTimes } from '@/features/contractions/stats';
import { SafetyNote } from '@/features/kicks/components';
import { useScreenStyle } from '@/features/settings/useScreenStyle';
import { confirm } from '@/lib/confirm';
import { formatDuration } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useNow } from '@/lib/useNow';
import { space } from '@/theme/tokens';

function KeepAwake() {
  useKeepAwake('contraction', { suppressDeactivateWarnings: true });
  return null;
}

const LENGTHS = [
  { label: '30 seconds', ms: 30_000 },
  { label: '1 minute', ms: 60_000 },
  { label: '1½ minutes', ms: 90_000 },
  { label: '2 minutes', ms: 120_000 },
];

export default function Contractions() {
  const style = useScreenStyle('contractions');
  const { data } = useContractions();
  const now = useNow(1000);
  const [shown, setShown] = useState(20);
  const [busy, setBusy] = useState(false);
  const list = withTimes(data ?? []);
  const open = list.find((x) => !x.ended_at);
  const forgotten = open && now - Date.parse(open.started_at) > FORGOTTEN_MS ? open : undefined;
  const running = forgotten ? undefined : open;
  const hour = lastHour(list, now);
  const latest = list[0];

  useTour('contractions', [
    {
      target: 'contractions.button',
      icon: 'timer',
      title: style === 'standard' ? 'Tap, then breathe' : 'One big button',
      body:
        style === 'standard'
          ? 'Tap when a contraction starts and again when it ends. While it runs, the circle grows and shrinks slowly, if you want something to breathe with. Your partner can tap for you.'
          : 'Tap when a contraction starts and tap again when it ends. Your partner can do it for you.',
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
    if (forgotten) return showToast('First say how long the last one was', 'timer');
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

  const hint = running
    ? style === 'standard'
      ? 'Follow the circle if it helps. The timer keeps going, even if you leave this screen.'
      : 'Breathe slowly. The timer keeps going, even if you leave this screen.'
    : latest
      ? `Last one started ${formatDuration(now - Date.parse(latest.started_at))} ago`
      : 'Ready when you are';

  return (
    <Screen
      noTopInset
      footer={
        style === 'other' ? (
          <CoachTarget id="contractions.button">
            <WideButton running={running} now={now} onPress={() => void toggle()} />
          </CoachTarget>
        ) : undefined
      }
    >
      {running ? <KeepAwake /> : null}
      {forgotten ? (
        <Card tone="secondary" style={styles.hour}>
          <Text variant="bodyStrong">The timer was left on</Text>
          <Text variant="small">It started {formatDuration(now - Date.parse(forgotten.started_at))} ago. About how long was that contraction?</Text>
          <View style={styles.lengths}>
            {LENGTHS.map((l) => (
              <Button key={l.ms} label={l.label} variant="secondary" size="md" onPress={() => void setContractionLength(forgotten, l.ms)} />
            ))}
          </View>
          <Button label="Not sure, delete it" icon="trash" variant="ghost" size="md" onPress={() => void remove(forgotten.id)} />
        </Card>
      ) : null}
      {style === 'standard' ? (
        <CoachTarget id="contractions.button" style={styles.center}>
          <BreathButton running={running} now={now} onPress={() => void toggle()} />
          <Text variant="small" tone="muted" align="center">
            {hint}
          </Text>
        </CoachTarget>
      ) : (
        <Text variant="small" tone="muted" align="center">
          {hint}
        </Text>
      )}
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
        <Card style={styles.hour}>
          <View style={styles.stats}>
            <Stat value={`${hour.count}`} label="timed" />
            <Stat value={hour.lastedMs == null ? '–' : formatDuration(hour.lastedMs)} label="average length" />
            <Stat value={hour.apartMs == null ? '–' : formatDuration(hour.apartMs)} label="average apart" />
          </View>
          {style === 'standard' && hour.count ? <HourHills list={list} now={now} /> : null}
        </Card>
      </CoachTarget>
      {style === 'standard' ? (
        <SafetyNote text="Little Steps can’t tell you when to go to hospital. Follow the plan you made with your doctor. Call the hospital straight away if you are bleeding, your waters break, baby moves less, or you are worried." />
      ) : null}
      <Text variant="heading">{style === 'standard' ? 'History' : 'Newest first'}</Text>
      {list.length ? (
        <Card style={styles.list}>
          {list.slice(0, shown).map((x, i) => (
            <ContractionRow key={x.id} x={x} now={now} first={i === 0} onDelete={() => void remove(x.id)} />
          ))}
        </Card>
      ) : (
        <EmptyState icon="timer-outline" title="Nothing timed yet" body="Each contraction you time is listed here with its length and spacing." />
      )}
      {list.length > shown ? <Button label="Show more" variant="ghost" size="md" onPress={() => setShown((n) => n + 40)} /> : null}
      {style === 'other' ? (
        <SafetyNote text="Little Steps can’t tell you when to go to hospital. Follow the plan you made with your doctor. Call the hospital straight away if you are bleeding, your waters break, baby moves less, or you are worried." />
      ) : null}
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
  center: { alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: -space.sm },
  hour: { gap: space.md },
  stats: { flexDirection: 'row', gap: space.sm },
  list: { paddingVertical: space.xs },
  lengths: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  flex: { flex: 1 },
});
