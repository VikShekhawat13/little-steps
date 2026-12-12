import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ChipGroup, NoteField, Screen, showToast, Text } from '@/components/ui';
import {
  INTENSITY_OPTIONS,
  POSITION_OPTIONS,
  SESSION_GOAL,
  intensityLabel,
  typeEmoji,
  typeLabel,
  type Intensity,
  type Position,
} from '@/features/kicks/labels';
import {
  deleteSession,
  updateSessionDetails,
  useSessionDetail,
  type KickSession,
  type Movement,
} from '@/features/kicks/repo';
import { activeDurationMs, timeToGoalMs } from '@/features/kicks/stats';
import { confirm } from '@/lib/confirm';
import { dayOf, formatDuration, formatTime, relativeDay } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function KickSessionDetail() {
  const { id, done } = useLocalSearchParams<{ id: string; done?: string }>();
  const { data, loading } = useSessionDetail(id);

  if (!data?.session) {
    return (
      <Screen noTopInset>
        {loading ? null : <Text tone="muted">This session was deleted.</Text>}
      </Screen>
    );
  }
  return <Detail session={data.session} movements={data.movements} justFinished={done === '1'} />;
}

function Detail({
  session,
  movements,
  justFinished,
}: {
  session: KickSession;
  movements: Movement[];
  justFinished: boolean;
}) {
  const { c } = useTheme();
  const [intensity, setIntensity] = useState<Intensity | null>(session.intensity);
  const [position, setPosition] = useState<Position | null>(session.position);
  const [note, setNote] = useState(session.note ?? '');
  const [saving, setSaving] = useState(false);
  const running = !session.ended_at;

  const toGoal = timeToGoalMs(session.started_at, movements.map((m) => m.at));
  const dirty = intensity !== session.intensity || position !== session.position || note.trim() !== (session.note ?? '');

  const save = async () => {
    setSaving(true);
    try {
      await updateSessionDetails(session.id, { intensity, position, note });
      haptic.success();
      showToast('Session saved', 'checkmark-circle');
      goBackOr('/kicks');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this session?',
      message: `This removes the session and its ${movements.length} movement${movements.length === 1 ? '' : 's'}.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteSession(session.id);
    haptic.warning();
    showToast('Session deleted', 'trash');
    goBackOr('/kicks');
  };

  return (
    <Screen
      noTopInset
      footer={
        <Button
          label={justFinished ? 'Done' : 'Save changes'}
          icon="checkmark"
          loading={saving}
          disabled={!justFinished && !dirty}
          onPress={() => void save()}
        />
      }
    >
      {justFinished ? (
        <Card tone="accent" style={styles.banner}>
          <Ionicons name="checkmark-circle" size={28} color={c.accent} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">Session saved</Text>
            <Text variant="small" tone="muted">
              Add how it felt below if you like. It’s all optional.
            </Text>
          </View>
        </Card>
      ) : null}

      <Card style={styles.stats}>
        <Stat value={`${movements.length}`} label="movements" />
        <Stat value={formatDuration(activeDurationMs(session))} label={running ? 'so far' : 'counting time'} />
        <Stat value={toGoal != null ? formatDuration(toGoal) : '—'} label={`to reach ${SESSION_GOAL}`} />
      </Card>
      <Text variant="small" tone="muted">
        {relativeDay(dayOf(session.started_at))}, started {formatTime(session.started_at)}
        {session.ended_at ? `, finished ${formatTime(session.ended_at)}` : ' (still running)'}
        {session.paused_ms > 0 ? ` · paused ${formatDuration(session.paused_ms)}` : ''}
      </Text>

      <Text variant="heading">How did it feel?</Text>
      <ChipGroup label="Overall strength" options={INTENSITY_OPTIONS} value={intensity} onChange={setIntensity} />
      <ChipGroup label="What were you doing?" options={POSITION_OPTIONS} value={position} onChange={setPosition} compact />
      <NoteField value={note} onChangeText={setNote} />

      <Text variant="heading">Timeline</Text>
      <Card style={styles.timeline}>
        {movements.length === 0 ? (
          <Text tone="muted">No movements in this session.</Text>
        ) : (
          movements.map((m, i) => (
            <View key={m.id} style={[styles.tlRow, i > 0 && { borderTopColor: c.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
              <Text variant="small" tone="muted" style={styles.tlIndex}>
                {i + 1}
              </Text>
              <Text variant="bodyStrong" style={styles.tlTime}>
                {formatTime(m.at)}
              </Text>
              <Text style={styles.flex}>
                {typeEmoji(m.type)} {[typeLabel(m.type) ?? 'Movement', intensityLabel(m.intensity)].filter(Boolean).join(' · ')}
              </Text>
            </View>
          ))
        )}
      </Card>

      <Button label="Delete session" icon="trash" variant="danger" size="md" onPress={() => void remove()} />
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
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
  banner: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  stats: { flexDirection: 'row', justifyContent: 'space-around' },
  stat: { flex: 1, gap: 2 },
  timeline: { paddingVertical: space.xs },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  tlIndex: { width: 22 },
  tlTime: { width: 78 },
  flex: { flex: 1, gap: 2 },
});
