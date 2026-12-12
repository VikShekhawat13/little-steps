import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, DateField, NoteField, Screen, showToast, Text, TextField } from '@/components/ui';
import { createFirst, deleteFirst, updateFirst, useFirsts, type First } from '@/features/baby/firsts';
import { FIRSTS } from '@/features/baby/labels';
import { useHousehold, type Child } from '@/features/household/repo';
import { confirm } from '@/lib/confirm';
import { today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';

/** Add (?child=&moment=) or edit (?id=&child=) one happy moment. */
export default function FirstEdit() {
  const { id, child, moment } = useLocalSearchParams<{ id?: string; child?: string; moment?: string }>();
  const { data: family } = useHousehold();
  const baby = family?.children.find((x) => x.id === child) ?? family?.children[0];
  const { data } = useFirsts(baby?.id);
  if (!baby || !data) return <Screen noTopInset>{null}</Screen>;
  const existing = data.find((x) => x.id === id) ?? null;
  if (id && !existing) {
    return (
      <Screen noTopInset>
        <Text tone="muted">This was deleted.</Text>
      </Screen>
    );
  }
  return <Form existing={existing} baby={baby} templateRef={existing ? existing.template_ref : (moment ?? null)} />;
}

function Form({ existing, baby, templateRef }: { existing: First | null; baby: Child; templateRef: string | null }) {
  const [title, setTitle] = useState(existing?.title ?? FIRSTS.find((f) => f.ref === templateRef)?.label ?? '');
  const [day, setDay] = useState(existing?.happened_on ?? today());
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (day < baby.birth_date || day > today()) return showToast('Pick a day between the birth and today', 'calendar');
    setSaving(true);
    try {
      const input = { child_id: baby.id, title, template_ref: templateRef, happened_on: day, note };
      if (existing) await updateFirst(existing.id, input);
      else await createFirst(input);
      haptic.success();
      showToast('Saved. What a moment!', 'heart');
      goBackOr('/care/firsts');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm({ title: `Delete “${existing.title}”?`, message: 'It will be removed from the diary.', confirmLabel: 'Delete', destructive: true }))) return;
    await deleteFirst(existing.id);
    showToast('Deleted', 'trash');
    goBackOr('/care/firsts');
  };

  return (
    <Screen noTopInset footer={<Button label="Save" icon="heart" disabled={!title.trim()} loading={saving} onPress={() => void save()} />}>
      <Stack.Screen options={{ title: existing ? 'Edit moment' : 'Add a moment' }} />
      <TextField label="What happened?" placeholder="e.g. First train ride" value={title} onChangeText={setTitle} maxLength={60} />
      <DateField label="When" value={day} onChange={setDay} minimumDate={baby.birth_date} maximumDate={today()} />
      <NoteField value={note} onChangeText={setNote} placeholder="e.g. in the kitchen, at breakfast" />
      {existing ? <Button label="Delete" icon="trash" variant="danger" size="md" onPress={() => void remove()} /> : null}
    </Screen>
  );
}
