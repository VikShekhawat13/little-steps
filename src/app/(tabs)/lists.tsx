import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { AddField, Button, Card, Hero, Screen, showToast, Text } from '@/components/ui';
import { checklistPacks, type ChecklistPack } from '@/content/checklists';
import { addPack, createList, useChecklists, type ChecklistSummary } from '@/features/checklists/repo';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const open = (id: string) => router.push({ pathname: '/care/list', params: { id } });

export default function ListsTab() {
  const { c } = useTheme();
  const { data } = useChecklists();
  const [adding, setAdding] = useState<string | null>(null);

  useTour('lists', [
    {
      target: 'lists.ready',
      icon: 'sparkles',
      title: 'A head start',
      body: 'Add a ready-made list and make it yours: change, remove or add anything.',
    },
    {
      target: 'lists.own',
      icon: 'create',
      title: 'Your own lists',
      body: 'Baby names, thank-you notes, things to ask grandma. Anything goes.',
    },
  ]);

  const lists = data ?? [];
  const missing = data ? checklistPacks.filter((p) => !lists.some((l) => l.template_ref === p.kind)) : [];
  const total = lists.reduce((n, l) => n + l.total, 0);
  const done = lists.reduce((n, l) => n + l.done, 0);

  const add = async (p: ChecklistPack) => {
    setAdding(p.kind);
    try {
      const id = await addPack(p.kind);
      haptic.success();
      open(id);
    } finally {
      setAdding(null);
    }
  };

  return (
    <Screen
      header={
        <Hero compact>
          <Text variant="title" tone="onHero">
            Lists
          </Text>
          <Text variant="bodyStrong" tone="onHero">
            {total ? `${done} of ${total} things done` : 'One less thing to keep in your head'}
          </Text>
        </Hero>
      }
    >
      <View style={styles.overlap}>
        {lists.map((l) => (
          <ListCard key={l.id} list={l} />
        ))}
        {data && !lists.length ? (
          <Card>
            <Text variant="bodyStrong">No lists yet</Text>
            <Text variant="small" tone="muted">
              Start with a ready-made one below.
            </Text>
          </Card>
        ) : null}
      </View>

      {missing.length ? (
        <CoachTarget id="lists.ready" style={styles.section}>
          <Text variant="heading">Ready-made lists</Text>
          {missing.map((p) => (
            <Card key={p.kind} style={styles.row}>
              <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
                <Ionicons name={p.icon} size={24} color={c.accent} />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{p.title}</Text>
                <Text variant="small" tone="muted">
                  {p.about}
                </Text>
              </View>
              <Button label="Add" variant="secondary" size="md" loading={adding === p.kind} onPress={() => void add(p)} accessibilityHint={p.title} />
            </Card>
          ))}
        </CoachTarget>
      ) : null}

      <CoachTarget id="lists.own" style={styles.section}>
        <Text variant="heading">Make your own</Text>
        <AddField
          label="List name"
          placeholder="e.g. Names we like"
          maxLength={60}
          buttonLabel="Create list"
          onAdd={async (title) => {
            const id = await createList(title);
            showToast('List created', 'checkmark-circle');
            open(id);
          }}
        />
      </CoachTarget>
    </Screen>
  );
}

function ListCard({ list }: { list: ChecklistSummary }) {
  const { c } = useTheme();
  const pack = checklistPacks.find((p) => p.kind === list.kind);
  const all = list.total > 0 && list.done === list.total;
  const fraction = list.total ? list.done / list.total : 0;
  return (
    <Card style={styles.row} onPress={() => open(list.id)} accessibilityLabel={`${list.title}, ${list.done} of ${list.total} done`}>
      <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
        <Ionicons name={pack?.icon ?? 'list'} size={24} color={c.primary} />
      </View>
      <View style={[styles.flex, styles.gap]}>
        <Text variant="bodyStrong">{list.title}</Text>
        <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
          <View style={[styles.fill, { backgroundColor: c.primary, width: `${Math.round(fraction * 100)}%` }]} />
        </View>
        <Text variant="small" tone="muted">
          {all ? 'All done 🎉' : list.total ? `${list.done} of ${list.total} done` : 'Empty'}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  overlap: { marginTop: -space.xxl - space.xs, gap: space.md },
  section: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  gap: { gap: space.xs },
  flex: { flex: 1 },
});
