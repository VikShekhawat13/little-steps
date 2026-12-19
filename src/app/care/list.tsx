import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { AddField, Button, Card, EmptyState, Screen, showToast, Text, TextField } from '@/components/ui';
import { checklistPacks } from '@/content/checklists';
import { buyingDisclaimer, canSkip, essentialsSections, essentialsSources } from '@/content/essentials';
import { track } from '@/features/analytics/usage';
import {
  addItem,
  addPackAdditions,
  buyingGuideFor,
  deleteItem,
  deleteList,
  formatMoney,
  renameList,
  restoreItem,
  setDone,
  setQuantity,
  shoppingTotals,
  useChecklist,
  type ChecklistItem,
} from '@/features/checklists/repo';
import { packItemInfo } from '@/features/checklists/info';
import { ItemRow } from '@/features/checklists/ItemRow';
import { confirm } from '@/lib/confirm';
import { relativeDay } from '@/lib/dates';
import { goBackOr } from '@/lib/nav';
import { space } from '@/theme/tokens';

export default function List() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useChecklist(id);
  const [showDone, setShowDone] = useState(true);
  useEffect(() => track('list_opened'), []);
  const [renaming, setRenaming] = useState<string | null>(null);
  const list = data?.list;
  const shopping = list?.kind === 'baby_essentials';

  useTour(
    shopping ? 'shopping' : 'list',
    [
      shopping
        ? {
            target: 'list.items',
            icon: 'cart',
            title: 'Plan, then buy',
            body: 'Tap ⓘ for what to look for, and a name for brands to compare and the price. Tick the box once you’ve bought it.',
          }
        : {
            target: 'list.items',
            icon: 'create',
            title: 'Make it yours',
            body: 'Tick the box when it’s done. Tap the text to change it or set a date, ⓘ to know more, and the bin to take it off.',
          },
    ],
    !!data?.items.length
  );

  if (!list || !data) return <Screen noTopInset>{loading ? null : <Text tone="muted">This list was deleted.</Text>}</Screen>;

  const open = data.items.filter((i) => !i.done);
  const done = data.items.filter((i) => i.done);
  const totals = shoppingTotals(data.items);
  const pack = checklistPacks.find((p) => p.kind === list.kind);
  const doneWord = shopping ? 'bought' : 'done';

  const remove = async () => {
    const ok = await confirm({
      title: `Delete “${list.title}”?`,
      message: 'The list and everything on it are deleted.',
      confirmLabel: 'Delete list',
      destructive: true,
    });
    if (!ok) return;
    await deleteList(list.id);
    showToast('List deleted', 'trash');
    goBackOr('/calendar?tab=lists');
  };

  const toggle = async (i: ChecklistItem) => {
    await setDone(i.id, !i.done);
    if (!i.done && open.length === 1) showToast(`${list.title}: all done!`, 'trophy');
  };

  const row = (i: ChecklistItem) => {
    const info = packItemInfo(list.kind, i.sort);
    const details = [
      i.price != null ? formatMoney(i.price * (i.quantity ?? 1)) : null,
      i.due_date && !i.done ? `Do it by: ${relativeDay(i.due_date)}` : null,
    ].filter(Boolean);
    return (
      <ItemRow
        key={i.id}
        checked={!!i.done}
        onToggle={() => void toggle(i)}
        title={i.done && i.quantity && i.quantity > 1 ? `${i.text} × ${i.quantity}` : i.text}
        subtitle={details.join(' · ') || undefined}
        note={info?.note}
        quantity={!i.done && (shopping || info?.counted || i.quantity != null) ? i.quantity : undefined}
        onQuantity={(n) => void setQuantity(i.id, n)}
        onDelete={() =>
          void deleteItem(i.id).then(() => showToast('Item deleted', 'trash', { label: 'Undo', run: () => void restoreItem(i.id) }))
        }
        onEdit={() => router.push({ pathname: '/care/list-item', params: { id: i.id } })}
      />
    );
  };

  const groups: { title: string; items: ChecklistItem[] }[] = shopping
    ? [...essentialsSections, 'Added by you']
        .map((title) => ({
          title,
          items: open.filter((i) => (buyingGuideFor(i, list.kind)?.section ?? 'Added by you') === title),
        }))
        .filter((g) => g.items.length)
    : [{ title: '', items: open }];

  const addNew = async () => {
    await addPackAdditions(list);
    showToast('New ideas added', 'sparkles');
  };

  return (
    <Screen noTopInset>
      <Stack.Screen options={{ title: list.title }} />
      {pack ? <Text tone="muted">{pack.about}</Text> : null}

      {shopping ? (
        <Card tone="accent">
          <Text variant="small">{buyingDisclaimer}</Text>
        </Card>
      ) : null}
      {data.additions ? (
        <Button
          label={`Add ${data.additions} new idea${data.additions === 1 ? '' : 's'} to this list`}
          icon="sparkles"
          variant="secondary"
          size="md"
          onPress={() => void addNew()}
        />
      ) : null}

      {shopping ? (
        <Card style={styles.totals}>
          <Total value={formatMoney(totals.bought)} label="bought" />
          <Total value={formatMoney(totals.planned - totals.bought)} label="still to buy" />
          <Total value={formatMoney(totals.planned)} label="in total" />
        </Card>
      ) : null}
      {shopping && totals.unpriced ? (
        <Text variant="small" tone="muted">
          {totals.unpriced} item{totals.unpriced === 1 ? ' has' : 's have'} no price yet. Prices are optional.
        </Text>
      ) : null}

      <CoachTarget id="list.items" style={styles.section}>
        {open.length ? (
          groups.map((g) => (
            <View key={g.title} style={styles.group}>
              {g.title ? (
                <Text variant="bodyStrong" accessibilityRole="header">
                  {g.title}
                </Text>
              ) : null}
              <Card style={styles.list}>{g.items.map(row)}</Card>
            </View>
          ))
        ) : (
          <EmptyState
            icon={done.length ? 'trophy-outline' : 'list-outline'}
            title={done.length ? 'All done!' : 'Nothing here yet'}
            body={done.length ? 'Put your feet up for a minute.' : 'Add the first item below.'}
          />
        )}
      </CoachTarget>

      <AddField
        label="Add an item"
        placeholder={shopping ? 'e.g. Baby monitor' : 'e.g. Call the hospital'}
        maxLength={160}
        onAdd={(t) => addItem(list.id, t)}
      />

      {done.length ? (
        <View style={styles.section}>
          <Button
            label={`${showDone ? 'Hide' : 'Show'} ${doneWord} (${done.length})`}
            icon={showDone ? 'chevron-up' : 'chevron-down'}
            variant="ghost"
            size="md"
            onPress={() => setShowDone((s) => !s)}
          />
          {showDone ? <Card style={styles.list}>{done.map(row)}</Card> : null}
        </View>
      ) : null}

      {shopping ? (
        <View style={styles.group}>
          <Text variant="small" tone="muted">
            {canSkip}
          </Text>
          <Text variant="small" tone="muted">
            {essentialsSources}
          </Text>
        </View>
      ) : null}

      {renaming != null ? (
        <View>
          <TextField label="List name" value={renaming} onChangeText={setRenaming} maxLength={60} />
          <Button
            label="Save name"
            size="md"
            disabled={!renaming.trim()}
            onPress={() => {
              void renameList(list.id, renaming).then(() => setRenaming(null));
            }}
          />
        </View>
      ) : (
        <View style={styles.manage}>
          <Button label="Rename" icon="create" variant="ghost" size="md" style={styles.flex} onPress={() => setRenaming(list.title)} />
          <Button label="Delete list" icon="trash" variant="danger" size="md" style={styles.flex} onPress={() => void remove()} />
        </View>
      )}
    </Screen>
  );
}

function Total({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.flex}>
      <Text variant="heading" align="center">
        {value}
      </Text>
      <Text variant="small" tone="muted" align="center">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  totals: { flexDirection: 'row', gap: space.sm },
  section: { gap: space.md },
  group: { gap: space.sm },
  list: { padding: space.xs },
  manage: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
