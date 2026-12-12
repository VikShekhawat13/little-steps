import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { dayOf, formatTime, relativeDay } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { kindOf, type Appointment } from './repo';

export function VisitRow({ visit }: { visit: Appointment & { open_questions: number } }) {
  const { c } = useTheme();
  const q = visit.open_questions;
  const when = `${relativeDay(dayOf(visit.starts_at))}, ${formatTime(visit.starts_at)}`;
  return (
    <Card
      style={styles.row}
      onPress={() => router.push({ pathname: '/care/visit', params: { id: visit.id } })}
      accessibilityLabel={`${visit.title}, ${when}`}
    >
      <View style={[styles.badge, { backgroundColor: c.secondarySoft }]}>
        <Text variant="heading">{kindOf(visit.kind).emoji}</Text>
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{visit.title}</Text>
        <Text variant="small" tone="muted">
          {[when, visit.place].filter(Boolean).join(' · ')}
        </Text>
        {q > 0 ? (
          <Text variant="small" tone="secondary">
            {q} question{q === 1 ? '' : 's'} to ask
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  badge: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});
