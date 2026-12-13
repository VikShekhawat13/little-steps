import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { useLogsBetween } from '@/features/baby/repo';
import { periodStats, weekRange } from '@/features/baby/stats';
import type { Child } from '@/features/household/repo';
import { today } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { kindWords, weekForToday } from './highlights';

/** "Week 6 with Baby" on Today. Opens the full look back. */
export function WeekCard({ baby }: { baby: Child }) {
  const { c } = useTheme();
  const now = useNow(60_000);
  const { week, finished } = weekForToday(baby.birth_date, today());
  const { from, to } = weekRange(baby.birth_date, week);
  const logs = useLogsBetween(baby.id, from, to).data;
  if (!logs) return null;
  const s = periodStats(logs, from, to, now);
  const numbers = [`${s.feeds} feed${s.feeds === 1 ? '' : 's'}`, `${s.nappies} ${s.nappies === 1 ? 'nappy' : 'nappies'}`, s.sleepMs ? `${Math.round(s.sleepMs / 3_600_000)} h of sleep` : null].filter(Boolean).join(' · ');
  const title = finished ? `Week ${week} with ${baby.nickname} is complete` : `Week ${week} with ${baby.nickname}`;
  return (
    <Card
      tone="secondary"
      style={styles.row}
      onPress={() => router.push({ pathname: '/care/highlights', params: { child: baby.id, week: String(week) } })}
      accessibilityLabel={`${title}. Open your highlights`}
    >
      <Ionicons name="sparkles" size={28} color={c.secondary} />
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        {s.entries ? <Text variant="small">{numbers}{finished ? '' : ' so far'}</Text> : null}
        <Text variant="small" tone="muted">
          {kindWords(s, finished)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: space.md }, flex: { flex: 1, gap: 2 } });
