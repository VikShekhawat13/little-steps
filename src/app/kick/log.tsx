import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ChipGroup, DateField, NoteField, Screen, showToast, Text, TimeField, type ChipOption } from '@/components/ui';
import {
  INTENSITY_OPTIONS,
  POSITION_OPTIONS,
  TYPE_OPTIONS,
  type Intensity,
  type MovementType,
  type Position,
} from '@/features/kicks/labels';
import { deleteMovement, getMovement, logMovement, updateMovement, type Movement } from '@/features/kicks/repo';
import { useQuery } from '@/db/useQuery';
import { confirm } from '@/lib/confirm';
import { dayOf, timeOf, today, toTimestamp } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { space } from '@/theme/tokens';

type When = '0' | '5' | '15' | '30' | '60' | 'other';
const WHEN_OPTIONS: readonly ChipOption<When>[] = [
  { value: '0', label: 'Just now' },
  { value: '5', label: '5 min ago' },
  { value: '15', label: '15 min ago' },
  { value: '30', label: '30 min ago' },
  { value: '60', label: '1 hour ago' },
  { value: 'other', label: 'Another time' },
];

/** Log one movement outside a session, or edit one (when opened with ?id=). */
export default function LogMovement() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, loading } = useQuery(['movement_event'], async () => (id ? getMovement(id) : null), [id]);
  if (id && (loading || !data)) {
    return <Screen noTopInset>{loading ? null : <Text tone="muted">This movement was deleted.</Text>}</Screen>;
  }
  return <MovementForm existing={data ?? null} />;
}

function MovementForm({ existing }: { existing: Movement | null }) {
  const [start] = useState(() => existing?.at ?? new Date().toISOString());
  const [day, setDay] = useState(dayOf(start));
  const [time, setTime] = useState(timeOf(start));
  const [when, setWhen] = useState<When | null>(existing ? 'other' : '0');
  const [type, setType] = useState<MovementType | null>(existing?.type ?? null);
  const [intensity, setIntensity] = useState<Intensity | null>(existing?.intensity ?? null);
  const [position, setPosition] = useState<Position | null>(existing?.position ?? null);
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    // Untouched: keep the exact second instead of rounding it to the minute.
    const moved = day !== dayOf(start) || time !== timeOf(start);
    const at =
      when === 'other' ? (moved ? toTimestamp(day, time) : start) : new Date(Date.now() - Number(when ?? '0') * 60_000).toISOString();
    if (Date.parse(at) > Date.now() + 60_000) return showToast('Pick a time up to now', 'time');
    setSaving(true);
    try {
      if (existing) {
        await updateMovement(existing.id, { at, type, intensity, position, note });
        showToast('Movement updated', 'checkmark-circle');
      } else {
        await logMovement({ at, type, intensity, position, note });
        showToast('Movement logged', 'footsteps');
      }
      haptic.success();
      goBackOr('/kicks');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({
      title: 'Delete this movement?',
      message: 'It will be removed from your history and trends.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteMovement(existing.id);
    haptic.warning();
    showToast('Movement deleted', 'trash');
    goBackOr('/kicks');
  };

  return (
    <Screen
      noTopInset
      footer={<Button label={existing ? 'Save changes' : 'Save movement'} icon="checkmark" loading={saving} onPress={() => void save()} />}
    >
      {existing ? null : (
        <>
          <Text tone="muted">Felt baby move outside a counting session? Save it here. Everything except the time is optional.</Text>
          <ChipGroup label="When" options={WHEN_OPTIONS} value={when} onChange={(v) => setWhen(v ?? '0')} compact />
        </>
      )}
      {when === 'other' ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <DateField label="Date" value={day} onChange={setDay} maximumDate={today()} />
          </View>
          <View style={styles.flex}>
            <TimeField label="Time" value={time} onChange={setTime} />
          </View>
        </View>
      ) : null}
      <ChipGroup label="Type" options={TYPE_OPTIONS} value={type} onChange={setType} />
      <ChipGroup label="Strength" options={INTENSITY_OPTIONS} value={intensity} onChange={setIntensity} />
      <ChipGroup label="What were you doing?" options={POSITION_OPTIONS} value={position} onChange={setPosition} compact />
      <NoteField value={note} onChangeText={setNote} />
      {existing ? (
        <View style={styles.danger}>
          <Button label="Delete movement" icon="trash" variant="danger" size="md" onPress={() => void remove()} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ danger: { marginTop: space.sm }, row: { flexDirection: 'row', gap: space.md }, flex: { flex: 1 } });
