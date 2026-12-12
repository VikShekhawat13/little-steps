import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { formatDuration, formatTime, dayOf, relativeDay } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { intensityLabel, positionLabel, SESSION_GOAL, typeEmoji, typeLabel } from './labels';
import type { Movement, SessionSummary } from './repo';
import { activeDurationMs, timeToGoalMs } from './stats';

/** One finished session in a list. */
export function SessionRow({ s }: { s: SessionSummary }) {
  const { c } = useTheme();
  const times = s.movement_times ? s.movement_times.split(',') : [];
  // With added movements in between, nobody knows when the tenth one was.
  const toGoal = s.added_count ? null : timeToGoalMs(s.started_at, times);
  const duration = activeDurationMs(s);
  const meta = [
    s.added_count ? (s.added_count === s.movement_count ? 'Added later' : `${s.added_count} added later`) : null,
    duration ? formatDuration(duration) : null,
    toGoal != null ? `${SESSION_GOAL} in ${formatDuration(toGoal)}` : null,
    intensityLabel(s.intensity),
    positionLabel(s.position),
  ].filter(Boolean);

  return (
    <Card
      style={styles.row}
      onPress={() => router.push({ pathname: '/kick/[id]', params: { id: s.id } })}
      accessibilityLabel={`${relativeDay(dayOf(s.started_at))} at ${formatTime(s.started_at)}, ${s.movement_count} movements`}
    >
      <View style={[styles.badge, { backgroundColor: c.primarySoft }]}>
        <Text variant="heading" tone="primary">
          {s.movement_count}
        </Text>
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">
          {relativeDay(dayOf(s.started_at))} · {formatTime(s.started_at)}
        </Text>
        <Text variant="small" tone="muted">
          {meta.join(' · ')}
        </Text>
        {s.note ? (
          <Text variant="small" numberOfLines={1}>
            “{s.note}”
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Card>
  );
}

/** A single movement logged outside a session. */
export function QuickLogRow({ m }: { m: Movement }) {
  const { c } = useTheme();
  const meta = [intensityLabel(m.intensity), positionLabel(m.position)].filter(Boolean);
  return (
    <Card
      style={styles.row}
      onPress={() => router.push({ pathname: '/kick/log', params: { id: m.id } })}
      accessibilityLabel={`${typeLabel(m.type) ?? 'Movement'} ${relativeDay(dayOf(m.at))} at ${formatTime(m.at)}`}
    >
      <View style={[styles.badge, { backgroundColor: c.secondarySoft }]}>
        <Text variant="heading">{typeEmoji(m.type)}</Text>
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">
          {typeLabel(m.type) ?? 'Movement'} · {relativeDay(dayOf(m.at))}, {formatTime(m.at)}
        </Text>
        {meta.length || m.note ? (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {[...meta, m.note ? `“${m.note}”` : null].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </View>
      <Ionicons name="create-outline" size={18} color={c.textMuted} />
    </Card>
  );
}

export function SafetyNote({ text }: { text: string }) {
  const { c } = useTheme();
  return (
    <Card tone="secondary" style={styles.safety}>
      <Ionicons name="call" size={20} color={c.secondary} />
      <Text variant="small" style={styles.flex}>
        {text}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  badge: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  safety: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
});
