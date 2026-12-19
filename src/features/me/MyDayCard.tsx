import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, ListRow, showToast, Text } from '@/components/ui';
import { moodOf } from '@/features/journal/repo';
import { useSettings } from '@/features/settings/store';
import { addDays, today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { meKind, valueText, type MeKind, type ShareKind } from './kinds';
import { addMe, deleteMe, useMyEntries } from './repo';
import { dayValue, moodDays } from './stats';

const openKind = (kind: MeKind) => router.push({ pathname: '/care/me-log', params: { kind } });

/** "How are you today?": mood, weight, activity, sleep and water for this parent. Everything is optional. */
export function MyDayCard() {
  const { c } = useTheme();
  const day = today();
  const sharing = useSettings((s) => s.meShare);
  // Weight isn't a daily thing: the last one from the past month is shown.
  const entries = useMyEntries(addDays(day, -30)).data ?? [];
  const mood = moodOf(moodDays(entries.filter((e) => e.kind === 'mood'), [day])[0].mood);
  const lastWeight = entries.find((e) => e.kind === 'weight');

  const tile = (kind: ShareKind, value: string | null, run: () => void, emoji?: string) => (
    <Pressable
      key={kind}
      accessibilityRole="button"
      accessibilityLabel={`${meKind(kind).label}: ${value ?? 'nothing yet'}`}
      onPress={() => {
        haptic.tap();
        run();
      }}
      style={({ pressed }) => [styles.tile, { backgroundColor: c.surfaceAlt }, pressed && styles.pressed]}
    >
      {emoji ? <Text variant="title">{emoji}</Text> : <Ionicons name={meKind(kind).icon} size={26} color={c.primary} style={styles.icon} />}
      <Text variant="small" tone="muted">
        {meKind(kind).label}
      </Text>
      <Text variant="bodyStrong" align="center">
        {value ?? 'Add'}
      </Text>
    </Pressable>
  );
  const of = (kind: MeKind) => {
    const v = dayValue(kind, entries, day);
    return v == null ? null : valueText(kind, v);
  };

  const water = async () => {
    const id = await addMe({ kind: 'water', at: new Date().toISOString(), value: 1, detail: null });
    showToast('One glass added', 'water', { label: 'Undo', run: () => void deleteMe(id) });
  };

  return (
    <Card style={styles.card}>
      <Text variant="heading">How are you today?</Text>
      <View style={styles.grid}>
        {tile('mood', mood?.label ?? null, () => router.push('/care/journal'), mood?.emoji)}
        {tile('weight', lastWeight?.value != null ? valueText('weight', lastWeight.value) : null, () => openKind('weight'))}
        {tile('activity', of('activity'), () => openKind('activity'))}
        {tile('sleep', of('sleep'), () => openKind('sleep'))}
        {tile('water', of('water'), () => void water())}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="My trends"
          onPress={() => router.push('/care/my-trends')}
          style={({ pressed }) => [styles.tile, { backgroundColor: c.secondarySoft }, pressed && styles.pressed]}
        >
          <Ionicons name="stats-chart" size={26} color={c.secondary} style={styles.icon} />
          <Text variant="small" tone="muted">
            Look back
          </Text>
          <Text variant="bodyStrong" align="center">
            My trends
          </Text>
        </Pressable>
      </View>
      <ListRow
        icon={sharing.length ? 'people' : 'lock-closed'}
        iconTone="accent"
        title={sharing.length ? `Your partner can see: ${sharing.map((k) => meKind(k).label.toLowerCase()).join(', ')}` : 'Only you can see this'}
        subtitle={sharing.length === 5 ? 'Change what you share' : 'What you keep to yourself is not in the backup. Choose what to share'}
        onPress={() => router.push('/care/my-sharing')}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, paddingBottom: space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { width: '31%', flexGrow: 1, minHeight: 96, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2, padding: space.sm },
  icon: { minHeight: 30 },
  pressed: { opacity: 0.7 },
});
