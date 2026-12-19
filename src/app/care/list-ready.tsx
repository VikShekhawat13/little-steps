import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AddField, Button, Card, EmptyState, Screen, showToast, Text } from '@/components/ui';
import { checklistPacks } from '@/content/checklists';
import { buyingDisclaimer, essentialsSections } from '@/content/essentials';
import {
  freshDraft,
  useDrafts,
  withItem,
  withoutItem,
  withQuantity,
  type Draft,
  type DraftItem,
  type PackKind,
} from '@/features/checklists/draft';
import { packItemInfo } from '@/features/checklists/info';
import { ItemRow } from '@/features/checklists/ItemRow';
import { addDraft } from '@/features/checklists/repo';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';

const OWN = 'Added by you';

/** A ready-made list, looked through and changed before it joins "My lists". */
export default function ReadyList() {
  const { kind } = useLocalSearchParams<{ kind: PackKind }>();
  const pack = checklistPacks.find((p) => p.kind === kind);
  const saved = useDrafts((s) => s.drafts[kind]);
  const put = useDrafts((s) => s.put);
  const [busy, setBusy] = useState(false);
  if (!pack) {
    return (
      <Screen noTopInset>
        <Text tone="muted">This list isn’t here any more.</Text>
      </Screen>
    );
  }

  const draft = saved ?? freshDraft(pack.kind);
  const change = (d: Draft) => put(pack.kind, d);
  const infoOf = (i: DraftItem) => (i.position == null ? null : packItemInfo(pack.kind, i.position));

  const row = (i: DraftItem) => {
    const info = infoOf(i);
    return (
      <ItemRow
        key={i.key}
        title={i.text}
        note={info?.note}
        quantity={(info?.counted ?? pack.shopping) ? i.quantity : undefined}
        onQuantity={(n) => change(withQuantity(draft, i.key, n))}
        onDelete={() => {
          const before = draft;
          change(withoutItem(draft, i.key));
          showToast('Taken off the list', 'trash', { label: 'Undo', run: () => change(before) });
        }}
      />
    );
  };
  const groups = pack.shopping
    ? [...essentialsSections, OWN]
        .map((title) => ({ title, items: draft.items.filter((i) => (infoOf(i)?.guide?.section ?? OWN) === title) }))
        .filter((g) => g.items.length)
    : [{ title: '', items: draft.items }];

  const add = async () => {
    setBusy(true);
    try {
      const id = await addDraft(pack.kind, draft);
      put(pack.kind, null);
      haptic.success();
      showToast('Added to My lists', 'checkmark-circle');
      router.replace({ pathname: '/care/list', params: { id } });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen noTopInset>
      <Stack.Screen options={{ title: pack.title }} />
      <Text tone="muted">{pack.about}. Take off what you don’t need, add your own, then keep it.</Text>
      {pack.shopping ? (
        <Card tone="accent">
          <Text variant="small">{buyingDisclaimer}</Text>
        </Card>
      ) : null}
      {draft.items.length ? (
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
        <EmptyState icon="list-outline" title="Nothing left on it" body="Add your own items below, or start over." />
      )}
      <AddField
        label="Add an item"
        placeholder={pack.shopping ? 'e.g. Baby monitor' : 'e.g. Call the hospital'}
        maxLength={160}
        onAdd={async (t) => change(withItem(draft, t))}
      />
      {saved ? <Button label="Start over" icon="refresh" variant="ghost" size="md" onPress={() => put(pack.kind, null)} /> : null}
      <Button label="Add this to My lists" icon="add-circle" loading={busy} disabled={!draft.items.length} onPress={() => void add()} />
    </Screen>
  );
}

const styles = StyleSheet.create({ group: { gap: space.sm }, list: { padding: space.xs } });
