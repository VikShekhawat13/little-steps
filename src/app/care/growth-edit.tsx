import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, DateField, NoteField, Screen, showToast, Text, TextField } from '@/components/ui';
import { createGrowth, deleteGrowth, looksTyped, MEASURES, toStored, toTyped, updateGrowth, useGrowth, type Growth, type Measure } from '@/features/baby/growth';
import { useHousehold, type Child } from '@/features/household/repo';
import { confirm } from '@/lib/confirm';
import { today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { decimal, numberOrNull } from '@/lib/numbers';

/** Add (?child=) or edit (?id=&child=) one set of measurements. */
export default function GrowthEdit() {
  const { id, child } = useLocalSearchParams<{ id?: string; child?: string }>();
  const { data: family } = useHousehold();
  const baby = family?.children.find((x) => x.id === child) ?? family?.children[0];
  const { data } = useGrowth(baby?.id);
  if (!baby || !data) return <Screen noTopInset>{null}</Screen>;
  const existing = data.find((g) => g.id === id) ?? null;
  if (id && !existing) {
    return (
      <Screen noTopInset>
        <Text tone="muted">This was deleted.</Text>
      </Screen>
    );
  }
  return <Form existing={existing} baby={baby} />;
}

function Form({ existing, baby }: { existing: Growth | null; baby: Child }) {
  const [day, setDay] = useState(existing?.measured_on ?? today());
  const [typed, setTyped] = useState<Record<Measure, string>>({
    weight_g: toTyped(existing?.weight_g ?? null, 'weight_g'),
    length_mm: toTyped(existing?.length_mm ?? null, 'length_mm'),
    head_mm: toTyped(existing?.head_mm ?? null, 'head_mm'),
  });
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);
  // "0" and "0." are still being typed, not a measurement.
  const stored = (k: Measure) => toStored(numberOrNull(typed[k]), k) || null;
  const missing = MEASURES.every((m) => stored(m.key) == null);

  const save = async () => {
    if (day < baby.birth_date || day > today()) return showToast('Pick a day between the birth and today', 'calendar');
    const odd = MEASURES.find((m) => !looksTyped(stored(m.key), m.key));
    if (odd) return showToast(`Check the ${odd.label.toLowerCase()}. It is in ${odd.unit}`, 'create');
    setSaving(true);
    try {
      const input = { child_id: baby.id, measured_on: day, weight_g: stored('weight_g'), length_mm: stored('length_mm'), head_mm: stored('head_mm'), note };
      if (existing) await updateGrowth(existing.id, input);
      else await createGrowth(input);
      haptic.success();
      showToast('Measurement saved', 'checkmark-circle');
      goBackOr('/care/growth');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm({ title: 'Delete this measurement?', message: 'It will be removed from the list and the line.', confirmLabel: 'Delete', destructive: true }))) return;
    await deleteGrowth(existing.id);
    showToast('Deleted', 'trash');
    goBackOr('/care/growth');
  };

  return (
    <Screen noTopInset footer={<Button label="Save" icon="checkmark" disabled={missing} loading={saving} onPress={() => void save()} />}>
      <Stack.Screen options={{ title: existing ? 'Edit measurement' : 'Add a measurement' }} />
      <Text tone="muted">Fill in what you have. One is enough.</Text>
      <DateField label="Measured on" value={day} onChange={setDay} minimumDate={baby.birth_date} maximumDate={today()} />
      {MEASURES.map((m) => (
        <TextField
          key={m.key}
          label={`${m.label} in ${m.unit}`}
          placeholder={`e.g. ${m.example}`}
          value={typed[m.key]}
          onChangeText={(t) => setTyped((s) => ({ ...s, [m.key]: decimal(t, m.key === 'weight_g' ? 2 : 3, m.places) }))}
          keyboardType="decimal-pad"
        />
      ))}
      <NoteField value={note} onChangeText={setNote} placeholder="e.g. measured at the 6-week visit" />
      {existing ? <Button label="Delete" icon="trash" variant="danger" size="md" onPress={() => void remove()} /> : null}
    </Screen>
  );
}
