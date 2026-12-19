import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Segmented, showToast, Text } from '@/components/ui';
import { useQuery } from '@/db/useQuery';
import { confirm } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { getCircleSetting, holdArrivalNews } from './repo';

/** The family circle, if this family has one: whether the news that baby is here is held back. */
export function useCircleNews(): { householdId: string; held: boolean } | null {
  const householdId = useSync((s) => (s.status === 'on' ? s.householdId : null));
  const { data } = useQuery(['circle_setting'], async () => (householdId ? await getCircleSetting(householdId) : null), [householdId]);
  return householdId && data ? { householdId, held: data.held } : null;
}

export type Tell = 'now' | 'later';

/** Asked when baby arrives. "Later" is picked first, so nobody is told by accident. */
export function TellCircle({ value, onChange }: { value: Tell; onChange: (v: Tell) => void }) {
  return (
    <View style={styles.ask}>
      <Text variant="bodyStrong">Tell the family circle?</Text>
      <Segmented<Tell>
        accessibilityLabel="Tell the family circle"
        value={value}
        onChange={onChange}
        options={[
          { value: 'later', label: 'Later' },
          { value: 'now', label: 'Now' },
        ]}
      />
      <Text variant="small" tone="muted">
        {value === 'later'
          ? 'Grandparents and family keep seeing the pregnancy until one of you tells them. Make sure both parents’ phones have this version of the app.'
          : 'Their app shows baby’s name and age as soon as your phone syncs.'}
      </Text>
    </View>
  );
}

/** Stays on Today and in Family circle until the parents share the news. */
export function ArrivalNewsCard() {
  const news = useCircleNews();
  const [busy, setBusy] = useState(false);
  if (!news?.held) return null;

  const tell = async () => {
    const ok = await confirm({
      title: 'Tell the family circle?',
      message: 'Everyone in your circle sees baby’s name and age. This can’t be taken back once their phones have it.',
      confirmLabel: 'Tell them',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await holdArrivalNews(news.householdId, false);
      haptic.success();
      showToast('Your family will see it soon', 'heart');
      void useSync.getState().syncNow();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card tone="accent" style={styles.card}>
      <Text variant="heading">Your family circle doesn’t know yet</Text>
      <Text>They still see the pregnancy. Share the news when you’re both ready.</Text>
      <Button label="Tell them baby is here" icon="heart" size="md" loading={busy} onPress={() => void tell()} />
    </Card>
  );
}

const styles = StyleSheet.create({ ask: { gap: space.sm }, card: { gap: space.md } });
