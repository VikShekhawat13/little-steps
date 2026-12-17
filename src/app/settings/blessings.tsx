import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Screen, showToast, Text } from '@/components/ui';
import { useQuery } from '@/db/useQuery';
import { blessingTitle, hideBlessing, listBlessings } from '@/features/circle/blessings';
import { getCircleSetting } from '@/features/circle/repo';
import { useSettings } from '@/features/settings/store';
import { confirm } from '@/lib/confirm';
import { formatDate } from '@/lib/dates';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';

/** Every ❤️ and blessing from the family circle, newest first. A parent can hide one for both parents. */
export default function BlessingsScreen() {
  const householdId = useSync((s) => s.householdId);
  const list = useQuery(['circle_item'], () => (householdId ? listBlessings(householdId) : Promise.resolve([])), [householdId]).data;

  // Opening the list counts as seeing them.
  const newest = list?.[0]?.at ?? null;
  useEffect(() => {
    const seen = useSettings.getState().blessingsSeenAt;
    if (newest && (!seen || newest > seen)) void useSettings.getState().set('blessingsSeenAt', newest);
  }, [newest]);

  const hide = async (id: string) => {
    if (!householdId) return;
    const ok = await confirm({
      title: 'Hide this message?',
      message: 'It’s removed from both parents’ phones. The one who sent it isn’t told.',
      confirmLabel: 'Hide',
      destructive: true,
    });
    if (!ok) return;
    try {
      const s = await getCircleSetting(householdId);
      if (!s) throw new Error('Open Family circle once, then try again.');
      await hideBlessing(householdId, s.key, s.version, id);
    } catch (e) {
      showToast(e instanceof Error ? e.message : String(e), 'alert-circle');
    }
  };

  return (
    <Screen noTopInset>
      {list && list.length === 0 ? (
        <Text tone="muted">
          Nothing yet. When someone in your family circle sends love or a blessing, it shows here and on Today.
        </Text>
      ) : null}
      {(list ?? []).map((b) => (
        <Card key={b.id} style={styles.gap}>
          <View style={styles.row}>
            <Text variant="bodyStrong" style={styles.flex}>
              {blessingTitle(b)}
            </Text>
            <Text variant="small" tone="muted">
              {formatDate(b.at.slice(0, 10), { year: true })}
            </Text>
          </View>
          {b.body ? <Text>“{b.body}”</Text> : null}
          <Text variant="small" tone="muted" onPress={() => void hide(b.id)} accessibilityRole="button" style={styles.hide}>
            Hide
          </Text>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  hide: { alignSelf: 'flex-end', paddingVertical: space.xs },
});
