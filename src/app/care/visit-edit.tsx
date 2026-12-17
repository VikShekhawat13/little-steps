import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, ChipGroup, DateField, NoteField, Screen, showToast, Text, TextField, TimeField, type ChipOption } from '@/components/ui';
import { track } from '@/features/analytics/usage';
import {
  APPOINTMENT_KINDS,
  createAppointment,
  deleteAppointment,
  kindOf,
  updateAppointment,
  useAppointment,
  type Appointment,
  type AppointmentKind,
} from '@/features/appointments/repo';
import { refreshReminders } from '@/features/reminders/reminders';
import { useSettings } from '@/features/settings/store';
import { confirm } from '@/lib/confirm';
import { defaultVisitStart, reminderNote, reminderTooLate } from '@/features/appointments/timing';
import { dayOf, timeOf, toTimestamp } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { requestReminderPermission } from '@/lib/notifications';

const REMINDERS: readonly ChipOption<string>[] = [
  { value: '60', label: '1 hour' },
  { value: '180', label: '3 hours' },
  { value: '1440', label: '1 day' },
  { value: '2880', label: '2 days' },
];

export default function VisitEdit() {
  const { id, kind, title } = useLocalSearchParams<{ id?: string; kind?: AppointmentKind; title?: string }>();
  const { data, loading } = useAppointment(id ?? '');
  if (id && !data?.appointment) {
    return <Screen noTopInset>{loading ? null : <Text tone="muted">This visit was deleted.</Text>}</Screen>;
  }
  return <VisitForm existing={data?.appointment ?? null} kind={kind} name={title} />;
}

function VisitForm({ existing, kind: startKind, name }: { existing: Appointment | null; kind?: AppointmentKind; name?: string }) {
  const remindersOn = useSettings((s) => s.remindersEnabled);
  const setSetting = useSettings((s) => s.set);
  const [kind, setKind] = useState<AppointmentKind>(existing?.kind ?? startKind ?? 'checkup');
  const [title, setTitle] = useState(existing?.title ?? name ?? '');
  const [start] = useState(defaultVisitStart);
  const [day, setDay] = useState(existing ? dayOf(existing.starts_at) : start.date);
  const [time, setTime] = useState(existing ? timeOf(existing.starts_at) : start.time);
  const [place, setPlace] = useState(existing?.place ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  // A day before, unless that's already past for the time a new visit starts with: then three hours.
  const [reminder, setReminder] = useState<string | null>(() =>
    existing ? (existing.reminder_minutes?.toString() ?? null) : reminderTooLate(toTimestamp(start.date, start.time), 1440) ? '180' : '1440'
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const input = {
        kind,
        title: title.trim() || kindOf(kind).label,
        starts_at: toTimestamp(day, time),
        place,
        note,
        reminder_minutes: reminder ? Number(reminder) : null,
      };
      // A reminder was asked for, so this is the moment to ask for permission.
      let blocked = false;
      if (reminder && !remindersOn) {
        const ok = await requestReminderPermission();
        if (ok) await setSetting('remindersEnabled', true);
        blocked = !ok;
      }
      if (existing) await updateAppointment(existing.id, input);
      const id = existing?.id ?? (await createAppointment(input));
      await refreshReminders();
      if (!existing) track('visit_saved');
      haptic.success();
      showToast(blocked ? 'Saved. Reminders are off on this phone' : existing ? 'Visit updated' : 'Visit added', 'calendar');
      if (existing) goBackOr('/calendar');
      else router.replace({ pathname: '/care/visit', params: { id } });
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({
      title: 'Delete this visit?',
      message: 'Its questions and reminder are deleted too.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteAppointment(existing.id);
    showToast('Visit deleted', 'trash');
    router.dismissTo('/calendar');
  };

  // Saying so beats a reminder that silently never comes.
  const startsAt = day && time ? toTimestamp(day, time) : null;
  const lateNote = startsAt ? reminderNote(startsAt, reminder ? Number(reminder) : null) : null;

  return (
    <Screen noTopInset footer={<Button label={existing ? 'Save changes' : 'Add visit'} icon="checkmark" loading={saving} onPress={() => void save()} />}>
      <Stack.Screen options={{ title: existing ? 'Edit visit' : 'Add a visit' }} />
      <ChipGroup label="What kind?" options={APPOINTMENT_KINDS} value={kind} onChange={(v) => setKind(v ?? kind)} compact />
      <TextField label="Name (optional)" placeholder={kindOf(kind).label} value={title} onChangeText={setTitle} maxLength={80} />
      <DateField label="Date" value={day} onChange={setDay} />
      <TimeField label="Time" value={time} onChange={setTime} />
      <TextField label="Where (optional)" placeholder="e.g. City Hospital, 2nd floor" value={place} onChangeText={setPlace} maxLength={120} />
      <ChipGroup label="Remind me before (tap again for no reminder)" options={REMINDERS} value={reminder} onChange={setReminder} compact />
      {lateNote ? (
        <Text variant="small" tone="muted">
          {lateNote}
        </Text>
      ) : null}
      <NoteField value={note} onChangeText={setNote} placeholder="e.g. bring the blue file" />
      {existing ? <Button label="Delete visit" icon="trash" variant="danger" size="md" onPress={() => void remove()} /> : null}
    </Screen>
  );
}
