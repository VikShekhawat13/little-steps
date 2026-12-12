import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button, ChipGroup, DateField, NoteField, Screen, showToast, Text, TextField, TimeField } from '@/components/ui';
import { COLOR_OPTIONS, FEED_OPTIONS, KIND, NAPPY_OPTIONS, SIZE_OPTIONS, TEXTURE_OPTIONS, type FeedMethod, type LogKind, type NappyMethod } from '@/features/baby/labels';
import { createLog, deleteLog, updateLog, useBabyLog, type BabyLog } from '@/features/baby/repo';
import { useHousehold } from '@/features/household/repo';
import { confirm } from '@/lib/confirm';
import { dayOf, timeOf, today, toTimestamp } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { digits, numberOrNull } from '@/lib/numbers';
import { space } from '@/theme/tokens';

/** Add a feed, nappy, sleep or medicine with details (?kind=&child=), or edit one (?id=). */
export default function BabyLogScreen() {
  const { id, kind, child } = useLocalSearchParams<{ id?: string; kind?: LogKind; child?: string }>();
  const { data, loading } = useBabyLog(id);
  const { data: family } = useHousehold();
  const childId = data?.child_id ?? child ?? family?.children[0]?.id;
  if (id && !data) return <Screen noTopInset>{loading ? null : <Text tone="muted">This was deleted.</Text>}</Screen>;
  if (!childId) return <Screen noTopInset>{null}</Screen>;
  const born = family?.children.find((b) => b.id === childId)?.birth_date;
  return <Form existing={data ?? null} kind={data?.kind ?? kind ?? 'feed'} childId={childId} born={born} />;
}

const MINUTE = 60_000;

function Form({ existing, kind, childId, born }: { existing: BabyLog | null; kind: LogKind; childId: string; born?: string }) {
  const [start] = useState(() => existing?.at ?? new Date().toISOString());
  const [day, setDay] = useState(dayOf(start));
  const [time, setTime] = useState(timeOf(start));
  const [method, setMethod] = useState(existing?.method ?? null);
  const [amount, setAmount] = useState(existing?.amount_ml?.toString() ?? '');
  const lengthMs = existing?.ended_at ? Date.parse(existing.ended_at) - Date.parse(existing.at) : null;
  const shownMinutes = lengthMs == null ? '' : String(Math.round(lengthMs / MINUTE));
  const [minutes, setMinutes] = useState(shownMinutes);
  const [name, setName] = useState(existing?.name ?? '');
  const [dose, setDose] = useState(existing?.dose ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [color, setColor] = useState(existing?.stool_color ?? null);
  const [texture, setTexture] = useState(existing?.stool_texture ?? null);
  const [size, setSize] = useState(existing?.stool_size ?? null);
  const [saving, setSaving] = useState(false);

  const breast = method === 'breast_left' || method === 'breast_right';
  const hasAmount = kind === 'feed' && (method === 'bottle' || method === 'pump');
  const hasMinutes = kind === 'sleep' || (kind === 'feed' && breast);
  const hasStool = kind === 'nappy' && (method === 'dirty' || method === 'both');
  const missing = kind === 'medicine' ? !name.trim() : kind === 'sleep' ? !existing && !minutes : !method;

  const save = async () => {
    const moved = day !== dayOf(start) || time !== timeOf(start);
    const at = moved ? toTimestamp(day, time) : start;
    if (born && day < born) return showToast('Pick a day since the birth', 'calendar');
    if (Date.parse(at) > Date.now() + MINUTE) {
      showToast('Pick a time up to now', 'time');
      return;
    }
    setSaving(true);
    try {
      // Not touched: keep the exact timed length instead of rounding it to minutes.
      const typed = numberOrNull(minutes);
      const length = !hasMinutes ? null : minutes === shownMinutes ? lengthMs : typed ? typed * MINUTE : null;
      const input = {
        child_id: childId,
        kind,
        at,
        ended_at: length != null ? new Date(Date.parse(at) + length).toISOString() : null,
        method,
        amount_ml: hasAmount ? numberOrNull(amount) : null,
        name: kind === 'medicine' ? name : null,
        dose: kind === 'medicine' ? dose : null,
        note,
        stool_color: hasStool ? color : null,
        stool_texture: hasStool ? texture : null,
        stool_size: hasStool ? size : null,
      };
      if (existing) await updateLog(existing.id, input);
      else await createLog(input);
      haptic.success();
      showToast(`${KIND[kind].label} saved`, 'checkmark-circle');
      goBackOr('/kicks');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({
      title: `Delete this ${KIND[kind].label.toLowerCase()}?`,
      message: 'It will be removed from the history.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteLog(existing.id);
    showToast('Deleted', 'trash');
    goBackOr('/kicks');
  };

  return (
    <Screen noTopInset footer={<Button label="Save" icon="checkmark" disabled={missing} loading={saving} onPress={() => void save()} />}>
      <Stack.Screen options={{ title: `${existing ? 'Edit' : 'Add'} ${KIND[kind].label.toLowerCase()}` }} />
      {kind === 'feed' ? (
        <ChipGroup<FeedMethod> label="How" options={FEED_OPTIONS} value={method as FeedMethod | null} onChange={setMethod} />
      ) : null}
      {kind === 'nappy' ? (
        <ChipGroup<NappyMethod> label="What was it?" options={NAPPY_OPTIONS} value={method as NappyMethod | null} onChange={setMethod} />
      ) : null}
      {hasStool ? (
        <>
          <ChipGroup label="Colour (optional)" options={COLOR_OPTIONS} value={color} onChange={setColor} compact />
          <ChipGroup label="Texture (optional)" options={TEXTURE_OPTIONS} value={texture} onChange={setTexture} compact />
          <ChipGroup label="How much (optional)" options={SIZE_OPTIONS} value={size} onChange={setSize} compact />
          <Text variant="small" tone="muted">
            This is your own record. You can show it at any visit.
          </Text>
        </>
      ) : null}
      {kind === 'medicine' ? (
        <>
          <TextField label="Name" placeholder="e.g. Vitamin D drops" value={name} onChangeText={setName} maxLength={80} />
          <TextField
            label="How much (optional)"
            placeholder="e.g. 1 ml"
            hint="Write what your doctor told you. The app doesn’t check doses."
            value={dose}
            onChangeText={setDose}
            maxLength={40}
          />
        </>
      ) : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <DateField label={kind === 'sleep' ? 'Fell asleep on' : 'Date'} value={day} onChange={setDay} minimumDate={born} maximumDate={today()} />
        </View>
        <View style={styles.flex}>
          <TimeField label={kind === 'sleep' ? 'Fell asleep at' : 'Time'} value={time} onChange={setTime} />
        </View>
      </View>
      {hasMinutes ? (
        <TextField
          label={kind === 'sleep' ? 'Slept for (minutes)' : 'Minutes (optional)'}
          placeholder={kind === 'sleep' ? 'e.g. 90' : 'e.g. 15'}
          hint={kind === 'sleep' && existing ? 'Leave empty if baby is still asleep' : undefined}
          value={minutes}
          onChangeText={(t) => setMinutes(digits(t, 4))}
          keyboardType="number-pad"
        />
      ) : null}
      {hasAmount ? (
        <TextField label="Amount in ml (optional)" placeholder="e.g. 60" value={amount} onChangeText={(t) => setAmount(digits(t, 4))} keyboardType="number-pad" />
      ) : null}
      <NoteField value={note} onChangeText={setNote} placeholder={kind === 'nappy' ? 'Anything you want to remember' : 'e.g. fell asleep halfway'} />
      {existing ? <Button label="Delete" icon="trash" variant="danger" size="md" onPress={() => void remove()} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: space.md }, flex: { flex: 1 } });
