import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button, ChipGroup, DateField, NoteField, Screen, Segmented, showToast, Text, TextField, TimeField } from '@/components/ui';
import { NOTE_KIND, NOTE_KINDS, noteKind, type NoteKind } from '@/features/baby/labels';
import { createNote, deleteNote, temperatureLooksTyped, updateNote, useBabyNote, type BabyNote } from '@/features/baby/notes';
import { useHousehold } from '@/features/household/repo';
import { confirm } from '@/lib/confirm';
import { dayOf, timeOf, today, toTimestamp } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { decimal, digits, numberOrNull } from '@/lib/numbers';
import { space } from '@/theme/tokens';

const OPTIONS = NOTE_KINDS.map((k) => ({ value: k, label: NOTE_KIND[k].label, emoji: NOTE_KIND[k].emoji }));

/** Something parents noticed (?kind=&child=), or edit one (?id=). */
export default function BabyNoteScreen() {
  const { id, kind, child } = useLocalSearchParams<{ id?: string; kind?: NoteKind; child?: string }>();
  const { data, loading } = useBabyNote(id);
  const { data: family } = useHousehold();
  const childId = data?.child_id ?? child ?? family?.children[0]?.id;
  if (id && !data) return <Screen noTopInset>{loading ? null : <Text tone="muted">This was deleted.</Text>}</Screen>;
  if (!childId) return <Screen noTopInset>{null}</Screen>;
  return <Form existing={data ?? null} first={data?.kind ?? kind ?? null} childId={childId} />;
}

function Form({ existing, first, childId }: { existing: BabyNote | null; first: NoteKind | null; childId: string }) {
  const [start] = useState(() => existing?.at ?? new Date().toISOString());
  const [kind, setKind] = useState<NoteKind | null>(first);
  const [day, setDay] = useState(dayOf(start));
  const [time, setTime] = useState(timeOf(start));
  const [value, setValue] = useState(existing?.value?.toString() ?? '');
  const [unit, setUnit] = useState<'°C' | '°F'>(existing?.unit ?? '°C');
  const [minutes, setMinutes] = useState(existing?.minutes?.toString() ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);

  const isTemp = kind === 'temperature';
  const degrees = numberOrNull(value);
  const missing = !kind || (isTemp ? degrees == null : kind === 'other' ? !note.trim() : false);

  const save = async () => {
    if (!kind) return;
    const moved = day !== dayOf(start) || time !== timeOf(start);
    const at = moved ? toTimestamp(day, time) : start;
    if (Date.parse(at) > Date.now() + 60_000) return showToast('Pick a time up to now', 'time');
    if (isTemp && !temperatureLooksTyped(degrees!, unit)) return showToast('Check the number and the unit', 'create');
    setSaving(true);
    try {
      const input = {
        child_id: childId,
        kind,
        at,
        value: isTemp ? degrees : null,
        unit: isTemp ? unit : null,
        minutes: noteKind(kind).minutes ? numberOrNull(minutes) : null,
        note,
      };
      if (existing) await updateNote(existing.id, input);
      else await createNote(input);
      haptic.success();
      showToast('Note saved', 'checkmark-circle');
      goBackOr('/care/baby-notes');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm({ title: 'Delete this note?', message: 'It will be removed from your notes.', confirmLabel: 'Delete', destructive: true }))) return;
    await deleteNote(existing.id);
    showToast('Deleted', 'trash');
    goBackOr('/care/baby-notes');
  };

  return (
    <Screen noTopInset footer={<Button label="Save" icon="checkmark" disabled={missing} loading={saving} onPress={() => void save()} />}>
      <Stack.Screen options={{ title: existing ? 'Edit note' : 'Add a baby note' }} />
      <ChipGroup label="What is it about?" options={OPTIONS} value={kind} onChange={(k) => k && setKind(k)} compact />
      {isTemp ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField
              label="Temperature"
              placeholder={unit === '°C' ? 'e.g. 36.8' : 'e.g. 98.2'}
              value={value}
              onChangeText={(t) => setValue(decimal(t, 3, 1))}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={styles.unit}>
            <Text variant="small" tone="muted">
              Unit
            </Text>
            <Segmented
              accessibilityLabel="Unit"
              value={unit}
              onChange={setUnit}
              options={[
                { value: '°C', label: '°C' },
                { value: '°F', label: '°F' },
              ]}
            />
          </View>
        </View>
      ) : null}
      {kind && noteKind(kind).minutes ? (
        <TextField label="Minutes (optional)" placeholder="e.g. 10" value={minutes} onChangeText={(t) => setMinutes(digits(t, 3))} keyboardType="number-pad" />
      ) : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <DateField label="Date" value={day} onChange={setDay} maximumDate={today()} />
        </View>
        <View style={styles.flex}>
          <TimeField label="Time" value={time} onChange={setTime} />
        </View>
      </View>
      <NoteField label={kind === 'other' ? 'Note' : 'Note (optional)'} value={note} onChangeText={setNote} placeholder={kind ? noteKind(kind).hint : 'Short and simple'} />
      {existing ? <Button label="Delete" icon="trash" variant="danger" size="md" onPress={() => void remove()} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: space.md }, flex: { flex: 1 }, unit: { width: 140, gap: space.xs } });
