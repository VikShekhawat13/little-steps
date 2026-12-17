import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { useQuery } from '@/db/useQuery';
import { useSettings } from '@/features/settings/store';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { blessingTitle, listBlessings, unseen } from './blessings';

/** On Today, for a parent: new love and blessings from the family circle. Gone once seen. */
export function LoveCard() {
  const { c } = useTheme();
  const householdId = useSync((s) => s.householdId);
  const seenAt = useSettings((s) => s.blessingsSeenAt);
  const all = useQuery(['circle_item'], () => (householdId ? listBlessings(householdId) : Promise.resolve([])), [householdId]).data ?? [];
  const fresh = unseen(all, seenAt);
  if (!fresh.length) return null;

  const markSeen = () => void useSettings.getState().set('blessingsSeenAt', fresh[0].at);
  const shown = fresh.slice(0, 2);

  return (
    <Card tone="primary" style={styles.gap} onPress={() => router.push('/settings/blessings')} accessibilityLabel={`${fresh.length} new from your family. Open`}>
      <View style={styles.row}>
        <Ionicons name="heart" size={22} color={c.primary} />
        <Text variant="heading" style={styles.flex}>
          Love from your family
        </Text>
        <Text variant="small" tone="primary" onPress={markSeen} accessibilityRole="button" style={styles.seen}>
          Seen
        </Text>
      </View>
      {shown.map((b) => (
        <View key={b.id} style={styles.item}>
          <Text variant="bodyStrong">{blessingTitle(b)}</Text>
          {b.body ? <Text numberOfLines={3}>“{b.body}”</Text> : null}
        </View>
      ))}
      {fresh.length > shown.length ? (
        <Text variant="small" tone="muted">
          And {fresh.length - shown.length} more
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  item: { gap: 2 },
  seen: { paddingVertical: space.xs, paddingLeft: space.md },
});
