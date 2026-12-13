import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { showToast, Text } from '@/components/ui';
import { detailsWelcome } from '@/features/reminders/babyReminders';
import { formatDuration, formatTime } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { ACTIVITY, KIND, methodLabel, noteKind, stoolLabels, type ActivityMethod } from './labels';
import type { BabyNote } from './notes';
import { closeDetails, isRunning, type BabyLog } from './repo';
import { sleepType } from './stats';

/** "Feed · Left breast · 15 min" */
export function describeLog(x: BabyLog): string {
  const lasted = x.ended_at ? formatDuration(Date.parse(x.ended_at) - Date.parse(x.at)) : x.kind === 'sleep' ? 'still asleep' : isRunning(x) ? 'running' : null;
  const what = {
    feed: x.method === 'pump' || x.method === 'water' ? [methodLabel(x.method)] : ['Feed', methodLabel(x.method)],
    nappy: ['Nappy', methodLabel(x.method)],
    sleep: [methodLabel(sleepType(x))],
    medicine: [x.name ?? 'Medicine'],
    activity: [(x.method === 'own' ? x.name : methodLabel(x.method)) ?? 'Activity'],
  }[x.kind];
  return [...what, ...stoolLabels(x), x.dose, x.amount_ml ? `${x.amount_ml} ml` : null, lasted]
    .filter(Boolean)
    .join(' · ');
}

const emojiOf = (x: BabyLog) => (x.kind === 'activity' ? (ACTIVITY[x.method as ActivityMethod] ?? ACTIVITY.own).emoji : KIND[x.kind].emoji);

export function LogRow({ log, offerDetails }: { log: BabyLog; offerDetails?: boolean }) {
  const { c } = useTheme();
  const text = describeLog(log);
  const open = () => {
    void haptic.tap();
    router.push({ pathname: '/care/baby-log', params: { id: log.id } });
  };
  const row = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text}, ${formatTime(log.at)}. Edit`}
      onPress={open}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surfaceAlt }]}
    >
      <Text variant="heading">{emojiOf(log)}</Text>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{text}</Text>
        {log.note ? (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {log.note}
          </Text>
        ) : null}
      </View>
      <Text variant="small" tone="muted">
        {formatTime(log.at)}
      </Text>
      <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
    </Pressable>
  );
  if (!offerDetails) return row;
  const done = () => {
    void haptic.tap();
    void closeDetails([log.id]).then(detailsWelcome);
    showToast('Lovely, saved as it is', 'checkmark-circle');
  };
  return (
    <View>
      {row}
      <View style={styles.offer}>
        <Offer label="Add details" about={text} onPress={open} />
        <Offer label="That’s all" about={text} onPress={done} quiet />
      </View>
    </View>
  );
}

function Offer({ label, about, quiet, onPress }: { label: string; about: string; quiet?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${about}`} onPress={onPress} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <Text variant="bodyStrong" tone={quiet ? 'muted' : 'primary'}>
        {label}
      </Text>
    </Pressable>
  );
}

/** "Temperature · 37.1 °C" */
export function describeNote(x: BabyNote): string {
  return [noteKind(x.kind).label, x.value != null ? `${x.value} ${x.unit ?? ''}`.trim() : null, x.minutes ? `${x.minutes} min` : null].filter(Boolean).join(' · ');
}

export function NoteRow({ note }: { note: BabyNote }) {
  const { c } = useTheme();
  const text = describeNote(note);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text}, ${formatTime(note.at)}. Edit`}
      onPress={() => {
        void haptic.tap();
        router.push({ pathname: '/care/baby-note', params: { id: note.id } });
      }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surfaceAlt }]}
    >
      <Text variant="heading">{noteKind(note.kind).emoji}</Text>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{text}</Text>
        {note.note ? (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {note.note}
          </Text>
        ) : null}
      </View>
      <Text variant="small" tone="muted">
        {formatTime(note.at)}
      </Text>
      <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 56, borderRadius: radius.md },
  flex: { flex: 1 },
  offer: { flexDirection: 'row', gap: space.xl, marginLeft: 48 },
  link: { minHeight: 44, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
