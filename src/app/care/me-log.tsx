import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ChipGroup, DateField, EmptyState, ListRow, Screen, showToast, Text, TextField } from '@/components/ui';
import { ACTIVITIES, activityOf, isMeKind, meKind, meLooksTyped, valueText, type ActivityType, type MeKind } from '@/features/me/kinds';
import { addMe, deleteMe, updateMe, useMeKind } from '@/features/me/repo';
import type { Entry } from '@/features/me/stats';
import { useSettings } from '@/features/settings/store';
import { confirm } from '@/lib/confirm';
import { addDays, dayOf, relativeDay, timeOf, today, toTimestamp } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { decimal, digits, numberOrNull } from '@/lib/numbers';
import { space } from '@/theme/tokens';

const FORM: Record<MeKind, { title: string; add: string; about: string }> = {
  weight: { title: 'My weight', add: 'Add a weight', about: 'Just the number, if you like to keep it. The app never says what it should be.' },
  activity: { title: 'My activity', add: 'Add an activity', about: 'A walk counts. So does five minutes of stretching.' },
  sleep: { title: 'My sleep', add: 'Add a sleep', about: 'Roughly is fine. Naps count too.' },
  water: { title: 'My water', add: 'Add water', about: 'One tap on the water tile adds a glass. Here you can add more, or change it.' },
};

/** Add, change or delete one parent's weight, activity, sleep or water. */
export default function MeLog() {
  const { kind: asked } = useLocalSearchParams<{ kind?: string }>();
  const kind: MeKind = isMeKind(asked) ? asked : 'activity';
  const { data } = useMeKind(kind);
  const shared = useSettings((s) => s.meShare.includes(kind));
  const [editing, setEditing] = useState<Entry | null>(null);
  const [round, setRound] = useState(0);
  if (!data) return <Screen noTopInset>{null}</Screen>;
  return (
    <Screen noTopInset>
      <Stack.Screen options={{ title: FORM[kind].title }} />
      <Text tone="muted">{FORM[kind].about}</Text>
      <Form
        key={`${kind}-${editing?.id ?? 'new'}-${round}`}
        kind={kind}
        existing={editing}
        onDone={() => {
          setEditing(null);
          setRound((n) => n + 1);
        }}
      />
      <Card style={styles.list}>
        <ListRow
          icon={shared ? 'people' : 'lock-closed'}
          iconTone="accent"
          title={shared ? 'Shared with your partner' : 'Only on this phone'}
          subtitle={shared ? 'And in your encrypted backup, if it is on' : 'Not in the backup: if this phone is lost, so is this'}
          onPress={() => router.push('/care/my-sharing')}
        />
      </Card>
      <Text variant="heading">Earlier</Text>
      {data.length ? (
        <Card style={styles.list}>
          {data.map((e) => (
            <ListRow
              key={e.id}
              icon={meKind(kind).icon}
              title={kind === 'activity' ? `${activityOf(e.detail).label}, ${valueText(kind, e.value ?? 0)}` : valueText(kind, e.value ?? 0)}
              subtitle={relativeDay(dayOf(e.at))}
              onPress={() => setEditing(e)}
            />
          ))}
        </Card>
      ) : (
        <EmptyState icon={meKind(kind).icon} title="Nothing yet" body="What you add shows here and in your trends." />
      )}
    </Screen>
  );
}

const asText = (n: number | null | undefined) => (n == null ? '' : String(n));

function Form({ kind, existing, onDone }: { kind: MeKind; existing: Entry | null; onDone: () => void }) {
  const v = existing?.value ?? null;
  const [day, setDay] = useState(existing ? dayOf(existing.at) : today());
  const [kg, setKg] = useState(kind === 'weight' && v != null ? asText(v / 1000) : '');
  const [hours, setHours] = useState(kind === 'sleep' && v != null ? asText(Math.floor(v / 60)) : '');
  const [minutes, setMinutes] = useState(v == null ? '' : kind === 'sleep' ? asText(v % 60) : kind === 'activity' ? asText(v) : '');
  const [glasses, setGlasses] = useState(kind === 'water' ? asText(v ?? 1) : '');
  const [type, setType] = useState<ActivityType | null>(kind === 'activity' && existing ? activityOf(existing.detail).value : null);
  const [busy, setBusy] = useState(false);

  const value =
    kind === 'weight'
      ? Math.round((numberOrNull(kg) ?? 0) * 1000)
      : kind === 'sleep'
        ? (numberOrNull(hours) ?? 0) * 60 + (numberOrNull(minutes) ?? 0)
        : (numberOrNull(kind === 'water' ? glasses : minutes) ?? 0);

  const save = async () => {
    if (day > today()) return showToast('Pick today or an earlier day', 'calendar');
    if (!meLooksTyped(kind, value)) return showToast(kind === 'weight' ? 'Check the number. It is in kilograms' : 'Check the number', 'create');
    setBusy(true);
    try {
      // The time of day is kept when the day stays the same. A day added later sits at noon.
      const at = existing && dayOf(existing.at) === day ? existing.at : day === today() ? new Date().toISOString() : toTimestamp(day, existing ? timeOf(existing.at) : '12:00');
      const input = { kind, at, value, detail: kind === 'activity' ? (type ?? 'other') : null };
      if (existing) await updateMe(existing.id, input);
      else await addMe(input);
      haptic.success();
      showToast('Saved', 'checkmark-circle');
      onDone();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm({ title: 'Delete this entry?', message: 'It is removed from your trends too.', confirmLabel: 'Delete', destructive: true }))) return;
    await deleteMe(existing.id);
    onDone();
  };

  return (
    <Card style={styles.form}>
      <Text variant="heading">{existing ? 'Change this entry' : FORM[kind].add}</Text>
      {kind === 'weight' ? (
        <TextField label="Weight in kg" placeholder="e.g. 60.5" value={kg} onChangeText={(t) => setKg(decimal(t, 3, 1))} keyboardType="decimal-pad" />
      ) : null}
      {kind === 'activity' ? (
        <>
          <ChipGroup label="What" options={ACTIVITIES} value={type} onChange={setType} />
          <ChipGroup
            label="How long"
            options={['15', '30', '45', '60'].map((m) => ({ value: m, label: `${m} min` }))}
            value={minutes}
            onChange={(m) => setMinutes(m ?? '')}
          />
          <TextField label="Or type the minutes" placeholder="e.g. 20" value={minutes} onChangeText={(t) => setMinutes(digits(t, 4))} keyboardType="number-pad" />
        </>
      ) : null}
      {kind === 'sleep' ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label="Hours" placeholder="e.g. 6" value={hours} onChangeText={(t) => setHours(digits(t, 2))} keyboardType="number-pad" />
          </View>
          <View style={styles.flex}>
            <TextField label="Minutes" placeholder="e.g. 30" value={minutes} onChangeText={(t) => setMinutes(digits(t, 2))} keyboardType="number-pad" />
          </View>
        </View>
      ) : null}
      {kind === 'water' ? <TextField label="Glasses" placeholder="e.g. 2" value={glasses} onChangeText={(t) => setGlasses(digits(t, 2))} keyboardType="number-pad" /> : null}
      <DateField label={kind === 'sleep' ? 'The day you woke up' : 'Day'} value={day} onChange={setDay} minimumDate={addDays(today(), -730)} maximumDate={today()} />
      <Button label="Save" icon="checkmark" disabled={!value} loading={busy} onPress={() => void save()} />
      {existing ? (
        <View style={styles.row}>
          <Button label="Cancel" variant="ghost" size="md" style={styles.flex} onPress={onDone} />
          <Button label="Delete" variant="danger" size="md" style={styles.flex} onPress={() => void remove()} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md },
  list: { padding: space.xs },
  row: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
