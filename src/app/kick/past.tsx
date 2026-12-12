import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button, ChipGroup, DateField, NoteField, Screen, showToast, Text, TextField, TimeField } from '@/components/ui';
import { useHousehold, type Pregnancy } from '@/features/household/repo';
import { INTENSITY_OPTIONS, POSITION_OPTIONS, type Intensity, type Position } from '@/features/kicks/labels';
import { createPastSession, updateSession, useSessionDetail, type KickSession } from '@/features/kicks/repo';
import { addDays, dayOf, timeOf, today, toTimestamp } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { digits, numberOrNull } from '@/lib/numbers';
import { space } from '@/theme/tokens';

const MINUTE = 60_000;

/** Add a counting session afterwards, or correct a saved one (?id=): when, about how many, and how it felt. */
export default function PastSession() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, loading } = useSessionDetail(id ?? '');
  const { data: family } = useHousehold();
  if (loading || !family) return <Screen noTopInset>{null}</Screen>;
  if (id && !data?.session) {
    return (
      <Screen noTopInset>
        <Text tone="muted">This session was deleted.</Text>
      </Screen>
    );
  }
  if (!family.pregnancy) return <Screen noTopInset>{null}</Screen>;
  const born = family.children.map((b) => b.birth_date).sort()[0];
  return <Form existing={data?.session ?? null} taps={data?.movements.length ?? 0} pregnancy={family.pregnancy} last={born ?? today()} />;
}

function Form({ existing, taps, pregnancy, last }: { existing: KickSession | null; taps: number; pregnancy: Pregnancy; last: string }) {
  const [start] = useState(() => existing?.started_at ?? new Date().toISOString());
  const [day, setDay] = useState(dayOf(start));
  const [time, setTime] = useState(timeOf(start));
  const lengthMs = existing?.ended_at ? Date.parse(existing.ended_at) - Date.parse(existing.started_at) : 0;
  const shownMinutes = lengthMs ? String(Math.round(lengthMs / MINUTE)) : '';
  const [minutes, setMinutes] = useState(shownMinutes);
  const [count, setCount] = useState(existing?.added_count ? String(existing.added_count) : '');
  const [intensity, setIntensity] = useState<Intensity | null>(existing?.intensity ?? null);
  const [position, setPosition] = useState<Position | null>(existing?.position ?? null);
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);

  // A session that was tapped live keeps its exact length; only its start and the missed movements can change.
  const timed = taps > 0;
  const added = numberOrNull(count) ?? 0;
  const first = addDays(pregnancy.due_date, -280);

  const save = async () => {
    const moved = day !== dayOf(start) || time !== timeOf(start);
    const startedAt = moved ? toTimestamp(day, time) : start;
    const length = timed || minutes === shownMinutes ? lengthMs : (numberOrNull(minutes) ?? 0) * MINUTE;
    if (day < first || day > last) return showToast('Pick a day during the pregnancy', 'calendar');
    if (Date.parse(startedAt) + length > Date.now() + MINUTE) return showToast('Pick a time up to now', 'time');
    setSaving(true);
    try {
      const input = { startedAt, lengthMs: length, addedCount: added, intensity, position, note };
      if (existing) await updateSession(existing, input);
      else await createPastSession(input);
      haptic.success();
      showToast(existing ? 'Session updated' : 'Session added', 'checkmark-circle');
      goBackOr('/kicks');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen noTopInset footer={<Button label="Save" icon="checkmark" disabled={!timed && added < 1} loading={saving} onPress={() => void save()} />}>
      <Stack.Screen options={{ title: existing ? 'Edit session' : 'Add a past session' }} />
      {existing ? null : <Text tone="muted">Counted without the app? Add what you remember. A rough number is fine.</Text>}
      <TextField
        label={timed ? 'Movements you didn’t tap (optional)' : 'About how many movements?'}
        hint={timed ? `${taps} ${taps === 1 ? 'was' : 'were'} tapped. These are added on top.` : undefined}
        placeholder={timed ? 'e.g. 3' : 'e.g. 8'}
        value={count}
        onChangeText={(t) => setCount(digits(t, 3))}
        keyboardType="number-pad"
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <DateField label="Date" value={day} onChange={setDay} minimumDate={first} maximumDate={last} />
        </View>
        <View style={styles.flex}>
          <TimeField label="Started at" value={time} onChange={setTime} />
        </View>
      </View>
      {timed ? null : (
        <TextField
          label="For how many minutes? (optional)"
          placeholder="e.g. 30"
          value={minutes}
          onChangeText={(t) => setMinutes(digits(t, 3))}
          keyboardType="number-pad"
        />
      )}
      <ChipGroup label="Overall strength (optional)" options={INTENSITY_OPTIONS} value={intensity} onChange={setIntensity} />
      <ChipGroup label="What were you doing? (optional)" options={POSITION_OPTIONS} value={position} onChange={setPosition} compact />
      <NoteField value={note} onChangeText={setNote} />
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: space.md }, flex: { flex: 1 } });
