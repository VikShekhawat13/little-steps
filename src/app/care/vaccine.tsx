import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, Card, ChipGroup, DateField, NoteField, Screen, showToast, Text, TextField, type ChipOption } from '@/components/ui';
import { CATEGORY_LABEL, hintFor, type ScheduleKind } from '@/content/schedules';
import {
  createScheduleItem,
  deleteScheduleItem,
  updateScheduleItem,
  useSchedule,
  type ScheduleItem,
  type ScheduleStatus,
  type ScheduleSubject,
} from '@/features/schedules/repo';
import { confirm } from '@/lib/confirm';
import { formatDate, today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';

const STATUS: readonly ChipOption<ScheduleStatus>[] = [
  { value: 'planned', label: 'Planned' },
  { value: 'done', label: 'Done' },
  { value: 'skipped', label: 'Not needed' },
];
const KINDS: readonly ChipOption<ScheduleKind>[] = [
  { value: 'vaccine', label: 'Vaccine', emoji: '💉' },
  { value: 'test', label: 'Test or scan', emoji: '🖥️' },
];

/** One vaccine or test: ?id= edits it, ?subject= adds a new one for the pregnancy or a baby. */
export default function Vaccine() {
  const { id, subject } = useLocalSearchParams<{ id?: string; subject?: string }>();
  const { data } = useSchedule();
  if (!data) return <Screen noTopInset>{null}</Screen>;
  const item = data.items.find((i) => i.id === id) ?? null;
  const owner = data.subjects.find((s) => s.id === (item?.subject_id ?? subject)) ?? (id ? undefined : data.subjects[0]);
  if (!owner || (id && !item)) {
    return (
      <Screen noTopInset>
        <Text tone="muted">This item was deleted.</Text>
      </Screen>
    );
  }
  return <Form existing={item} owner={owner} />;
}

function Form({ existing, owner }: { existing: ScheduleItem | null; owner: ScheduleSubject }) {
  const [kind, setKind] = useState<ScheduleKind>(existing?.kind ?? 'vaccine');
  const [name, setName] = useState(existing?.name ?? '');
  const [dueDate, setDueDate] = useState<string | null>(existing?.due_date ?? null);
  const [status, setStatus] = useState<ScheduleStatus>(existing?.status ?? 'planned');
  const [doneDate, setDoneDate] = useState(existing?.done_date ?? today());
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);
  const hint = hintFor(existing?.template_ref ?? null);

  const save = async () => {
    setSaving(true);
    try {
      const input = { kind, name, due_date: dueDate, status, done_date: doneDate, note };
      if (existing) await updateScheduleItem(existing.id, input);
      else await createScheduleItem(owner, input);
      haptic.success();
      showToast('Saved', 'checkmark-circle');
      goBackOr('/calendar');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({
      title: `Delete “${existing.name}”?`,
      message: 'It disappears from your list. If it just isn’t needed, choose “Not needed” instead.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteScheduleItem(existing.id);
    showToast('Deleted', 'trash');
    goBackOr('/calendar');
  };

  return (
    <Screen noTopInset footer={<Button label="Save" icon="checkmark" disabled={!name.trim()} loading={saving} onPress={() => void save()} />}>
      <Stack.Screen options={{ title: existing ? existing.name : `Add for ${owner.name}` }} />
      {existing?.when_label ? (
        <Card>
          <Text variant="bodyStrong">Usual time: {existing.when_label}</Text>
          <Text variant="small" tone="muted">
            {[CATEGORY_LABEL[existing.category], hint].filter(Boolean).join(' · ')}
          </Text>
        </Card>
      ) : (
        <ChipGroup label="What is it?" options={KINDS} value={kind} onChange={(v) => setKind(v ?? kind)} />
      )}
      <TextField label="Name" placeholder="e.g. Flu injection" value={name} onChangeText={setName} maxLength={80} />
      <ChipGroup label="Status" options={STATUS} value={status} onChange={(v) => setStatus(v ?? status)} />
      {status === 'done' ? <DateField label="Done on" value={doneDate} onChange={setDoneDate} maximumDate={today()} /> : null}
      {status === 'planned' ? (
        <>
          <DateField
            key={dueDate ? 'set' : 'unset'}
            label="Your date (optional)"
            value={dueDate}
            onChange={setDueDate}
            hint={!dueDate && existing?.date ? `Now using the usual time, from ${formatDate(existing.date)}` : undefined}
          />
          {dueDate ? <Button label="Clear this date" variant="ghost" size="md" onPress={() => setDueDate(null)} /> : null}
          <Button
            label="Add a visit for this"
            icon="calendar"
            variant="secondary"
            disabled={!name.trim()}
            onPress={() =>
              router.push({
                pathname: '/care/visit-edit',
                params: { kind: owner.subject === 'child' ? 'baby' : kind === 'vaccine' ? 'vaccine' : 'scan', title: name.trim() },
              })
            }
          />
        </>
      ) : null}
      <NoteField value={note} onChangeText={setNote} placeholder="e.g. clinic is closed on Sundays" />
      {existing ? <Button label="Delete" icon="trash" variant="danger" size="md" onPress={() => void remove()} /> : null}
    </Screen>
  );
}
