import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, DateField, Screen, showToast, Text, TextField } from '@/components/ui';
import type { ChecklistKind } from '@/content/checklists';
import { brandsDisclaimer, buyingDisclaimer, feedingNote } from '@/content/essentials';
import { buyingGuideFor, deleteItem, updateItem, useChecklistItem, type ChecklistItem } from '@/features/checklists/repo';
import { packItemInfo } from '@/features/checklists/info';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { digits, numberOrNull } from '@/lib/numbers';
import { space } from '@/theme/tokens';

export default function ListItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useChecklistItem(id);
  if (!data) return <Screen noTopInset>{loading ? null : <Text tone="muted">This item was deleted.</Text>}</Screen>;
  return <Form item={data} />;
}

function Form({ item }: { item: ChecklistItem & { kind: ChecklistKind } }) {
  const [text, setText] = useState(item.text);
  const [dueDate, setDueDate] = useState(item.due_date);
  const [quantity, setQuantity] = useState(item.quantity?.toString() ?? '');
  const [price, setPrice] = useState(item.price?.toString() ?? '');
  const [saving, setSaving] = useState(false);
  const shopping = item.kind === 'baby_essentials';
  const guide = buyingGuideFor(item, item.kind);
  const note = packItemInfo(item.kind, item.sort)?.note;

  const save = async () => {
    setSaving(true);
    try {
      await updateItem(item.id, { text, due_date: dueDate, quantity: numberOrNull(quantity) || null, price: numberOrNull(price) });
      haptic.success();
      showToast('Saved', 'checkmark-circle');
      goBackOr('/calendar?tab=lists');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    await deleteItem(item.id);
    showToast('Item deleted', 'trash');
    goBackOr('/calendar?tab=lists');
  };

  return (
    <Screen noTopInset footer={<Button label="Save" icon="checkmark" disabled={!text.trim()} loading={saving} onPress={() => void save()} />}>
      <TextField label="Item" value={text} onChangeText={setText} maxLength={160} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField label="How many" value={quantity} onChangeText={(t) => setQuantity(digits(t, 3))} keyboardType="number-pad" placeholder="Optional" />
        </View>
        {shopping ? (
          <View style={styles.flex}>
            <TextField label="Price of one (₹)" value={price} onChangeText={(t) => setPrice(digits(t, 7))} keyboardType="number-pad" placeholder="Optional" />
          </View>
        ) : null}
      </View>
      {note && !guide ? (
        <Card style={styles.guide}>
          <Text variant="bodyStrong">Good to know</Text>
          <Text>{note}</Text>
        </Card>
      ) : null}
      {guide ? (
        <Card style={styles.guide}>
          <Text variant="bodyStrong">What to look for: {guide.name}</Text>
          <Text>{guide.tip}</Text>
          {guide.brands ? (
            <View>
              <Text variant="bodyStrong">A few brands to compare</Text>
              <Text>{guide.brands.join(' · ')}</Text>
              <Text variant="small" tone="muted">
                {brandsDisclaimer}
              </Text>
            </View>
          ) : null}
          {/bottle|pump/i.test(guide.name) ? (
            <Text variant="small" tone="muted">
              {feedingNote}
            </Text>
          ) : null}
          <Text variant="small" tone="muted">
            {buyingDisclaimer}
          </Text>
        </Card>
      ) : null}
      <DateField
        key={dueDate ? 'set' : 'unset'}
        label="Do it by (optional)"
        value={dueDate}
        onChange={setDueDate}
        hint="Items with a date show up on Today"
      />
      {dueDate ? <Button label="Clear date" variant="ghost" size="md" onPress={() => setDueDate(null)} /> : null}
      <Button label="Delete item" icon="trash" variant="danger" size="md" onPress={() => void remove()} />
    </Screen>
  );
}

const styles = StyleSheet.create({ guide: { gap: space.md }, row: { flexDirection: 'row', gap: space.md }, flex: { flex: 1 } });
