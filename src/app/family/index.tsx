import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Screen, Text } from '@/components/ui';
import { useQuery } from '@/db/useQuery';
import { useBoot } from '@/features/app/boot';
import { SendLove } from '@/features/circle/SendLove';
import { familyView } from '@/features/circle/view';
import { forgetFollow, listFollows, listItems, syncCircles } from '@/features/circle/viewer';
import { confirm } from '@/lib/confirm';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** What a relative sees: the family's week or baby's age, and the moments the parents chose to share. Read-only. */
export default function FamilyHome() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const refreshGate = useBoot((s) => s.refreshGate);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const follows = useQuery(['circle_follow'], () => listFollows()).data ?? [];
  const current = follows.find((f) => f.householdId === picked) ?? follows[0] ?? null;
  const items = useQuery(['circle_item'], () => (current ? listItems(current.householdId) : Promise.resolve([])), [current?.householdId]).data ?? [];
  const view = familyView(items);

  const refresh = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await syncCircles();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  const forget = async () => {
    if (!current) return;
    const ok = await confirm({
      title: 'Remove from this phone?',
      message: 'What they shared is deleted from this phone. To follow them again, ask for a new invite.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    await forgetFollow(current.householdId);
    await refreshGate();
    if (!useBoot.getState().hasCircle) router.replace('/onboarding');
  };

  return (
    <Screen
      header={
        <View style={[styles.top, { paddingTop: insets.top + space.md }]}>
          <View style={styles.flex}>
            <Text variant="small" tone="muted">
              Little Steps · Family circle
            </Text>
            <Text variant="title">{view.family ?? 'Your family'}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="More" onPress={() => router.push('/family/more')} hitSlop={12}>
            <Ionicons name="settings-outline" size={24} color={c.primary} />
          </Pressable>
        </View>
      }
    >
      {follows.length > 1 ? (
        <View style={styles.chips}>
          {follows.map((f, i) => (
            <Pressable
              key={f.householdId}
              accessibilityRole="button"
              onPress={() => setPicked(f.householdId)}
              style={[styles.chip, { backgroundColor: f.householdId === current?.householdId ? c.primarySoft : c.surfaceAlt }]}
            >
              <Text variant="small">Family {i + 1}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {current?.removed ? (
        <Card tone="secondary" style={styles.gap}>
          <Text variant="heading">You’re no longer in this circle</Text>
          <Text>The parents took this phone out of their family circle. You still see what they shared until then.</Text>
          <Button label="Remove from this phone" variant="secondary" size="md" onPress={() => void forget()} />
        </Card>
      ) : current && !current.active ? (
        <Card tone="secondary" style={styles.gap}>
          <Text variant="heading">Updates are paused</Text>
          <Text>You still see what they shared before. New updates come back by themselves when the family turns them on again.</Text>
        </Card>
      ) : null}

      <Card tone="primary" style={styles.hero}>
        <Ionicons name="heart" size={28} color={c.primary} />
        <Text variant="title">{view.headline}</Text>
        {view.lines.map((l) => (
          <Text key={l}>{l}</Text>
        ))}
      </Card>

      {view.nextVisit ? <Row icon="medkit" title="Next visit" body={view.nextVisit} /> : null}
      {view.bag ? <Row icon="bag-handle" title="Hospital bag" body={`${view.bag.done} of ${view.bag.total} packed`} /> : null}
      {view.nextVaccine ? <Row icon="shield-checkmark" title="Next vaccine" body={view.nextVaccine} /> : null}

      {view.firsts.length ? (
        <Card style={styles.gap}>
          <Text variant="heading">Firsts</Text>
          {view.firsts.map((f) => (
            <View key={f.id} style={styles.line}>
              <Ionicons name="star" size={18} color={c.accent} />
              <Text style={styles.flex}>{f.title}</Text>
              <Text variant="small" tone="muted">
                {f.when}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {view.growth.length ? (
        <Card style={styles.gap}>
          <Text variant="heading">Growing</Text>
          {view.growth.map((g) => (
            <View key={g.id} style={styles.line}>
              <Text style={styles.flex}>{g.text}</Text>
              <Text variant="small" tone="muted">
                {g.when}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {current ? <SendLove follow={current} /> : null}

      {view.letters.map((l) => (
        <Card key={l.id} style={styles.gap}>
          <Text variant="small" tone="muted">
            A letter to baby · {l.when}
          </Text>
          <Text>{l.body}</Text>
        </Card>
      ))}

      <Text variant="small" tone="muted" align="center">
        You see what the parents choose to share. {busy ? 'Looking for news…' : ''}
      </Text>
      {error ? <Text tone="danger">{error}</Text> : null}
    </Screen>
  );
}

function Row({ icon, title, body }: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }) {
  const { c } = useTheme();
  return (
    <Card style={styles.row}>
      <Ionicons name={icon} size={22} color={c.secondary} />
      <View style={styles.flex}>
        <Text variant="small" tone="muted">
          {title}
        </Text>
        <Text variant="bodyStrong">{body}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.md },
  flex: { flex: 1 },
  gap: { gap: space.sm },
  hero: { gap: space.xs, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chips: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  chip: { paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.lg },
});
