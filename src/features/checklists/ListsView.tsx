import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { AddField, Card, showToast, Text } from '@/components/ui';
import { checklistPacks } from '@/content/checklists';
import { createList, useChecklists, type ChecklistSummary } from '@/features/checklists/repo';
import { stageOf, useHousehold } from '@/features/household/repo';
import { ReadyCard } from '@/features/today/expecting';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const open = (id: string) => router.push({ pathname: '/care/list', params: { id } });

/** The Lists part of Organise: the family's own lists, then the ready-made ones. */
export function ListsView() {
  const { c } = useTheme();
  const { data } = useChecklists();

  useTour('lists', [
    {
      target: 'lists.ready',
      icon: 'sparkles',
      title: 'A head start',
      body: 'Open a ready-made list, take off or add anything, then add it to My lists.',
    },
    {
      target: 'lists.own',
      icon: 'create',
      title: 'Your own lists',
      body: 'Baby names, thank-you notes, things to ask grandma. Anything goes.',
    },
  ]);
  const expecting = stageOf(useHousehold().data) === 'pregnant';

  const lists = data ?? [];
  const missing = data ? checklistPacks.filter((p) => !lists.some((l) => l.template_ref === p.kind)) : [];
  const total = lists.reduce((n, l) => n + l.total, 0);
  const done = lists.reduce((n, l) => n + l.done, 0);

  return (
    <>
      {expecting ? <ReadyCard /> : null}
      <View style={styles.section}>
        <Card style={styles.mine}>
          <Text variant="heading">My lists</Text>
          {total ? (
            <Text tone="muted">
              {done} of {total} things done
            </Text>
          ) : null}
          {data && !lists.length ? (
            <Text tone="muted">Nothing here yet. Open a ready-made list below, make it yours and add it, or start your own.</Text>
          ) : null}
        </Card>
        {lists.map((l) => (
          <ListCard key={l.id} list={l} />
        ))}
      </View>

      {missing.length ? (
        <CoachTarget id="lists.ready" style={styles.section}>
          <Text variant="heading">Ready-made lists</Text>
          {missing.map((p) => (
            <Card
              key={p.kind}
              style={styles.row}
              onPress={() => router.push({ pathname: '/care/list-ready', params: { kind: p.kind } })}
              accessibilityLabel={`${p.title}. ${p.about}. Look through it`}
            >
              <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
                <Ionicons name={p.icon} size={24} color={c.accent} />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{p.title}</Text>
                <Text variant="small" tone="muted">
                  {p.about} · {p.items.length} ideas
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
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
    </>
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
  mine: { gap: space.xs },
  section: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  gap: { gap: space.xs },
  flex: { flex: 1 },
});
