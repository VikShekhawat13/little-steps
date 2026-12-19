import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { HelpTip } from '@/components/coachmarks/Coachmarks';
import { Button, Card, DateField, ListRow, Screen, showToast, Text, TextField } from '@/components/ui';
import { dueDateBounds, pregnancyProgress } from '@/features/household/pregnancy';
import {
  addPregnancy,
  setPregnancyPaused,
  updateHouseholdNickname,
  updatePregnancyDates,
  useHousehold,
  type Child,
  type Household,
  type Pregnancy,
} from '@/features/household/repo';
import { confirm } from '@/lib/confirm';
import { formatDate, today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { space } from '@/theme/tokens';

export default function FamilySettings() {
  const { data } = useHousehold();
  if (!data?.household) return <Screen noTopInset>{null}</Screen>;
  return <FamilyForm household={data.household} pregnancy={data.pregnancy} babies={data.children} />;
}

function FamilyForm({ household, pregnancy, babies }: { household: Household; pregnancy: Pregnancy | null; babies: Child[] }) {
  const [nickname, setNickname] = useState(household.nickname);
  const [dueDate, setDueDate] = useState(pregnancy?.due_date ?? null);
  const [saving, setSaving] = useState(false);

  const bounds = dueDateBounds(today());
  const p = dueDate ? pregnancyProgress(dueDate, today()) : null;
  const paused = pregnancy?.status === 'paused';

  const save = async () => {
    setSaving(true);
    try {
      if (nickname.trim() !== household.nickname) await updateHouseholdNickname(household.id, nickname);
      if (!babies.length && dueDate && dueDate !== pregnancy?.due_date) {
        // A directly entered due date replaces any period-based estimate.
        if (pregnancy) await updatePregnancyDates(pregnancy.id, dueDate, null);
        else await addPregnancy(dueDate);
      }
      haptic.success();
      showToast('Saved', 'checkmark-circle');
      goBackOr('/settings');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const pause = async () => {
    if (!pregnancy) return;
    if (
      !paused &&
      !(await confirm({
        title: 'Hide the pregnancy view?',
        message: 'Weeks, the countdown, the kick counter and week notes are hidden, on your partner’s phone too if it is connected. Nothing is deleted, and you can bring it all back here.',
        confirmLabel: 'Hide it',
      }))
    )
      return;
    await setPregnancyPaused(pregnancy.id, !paused);
    showToast(paused ? 'The pregnancy view is back' : 'Hidden. Take all the time you need', 'heart');
    router.dismissTo('/');
  };

  return (
    <Screen noTopInset footer={<Button label="Save changes" icon="checkmark" disabled={!nickname.trim()} loading={saving} onPress={save} />}>
      <TextField
        label="Your family’s nickname"
        value={nickname}
        onChangeText={setNickname}
        maxLength={40}
        autoCapitalize="words"
        hint="Shared with your partner’s phone. Your own name is in Profile → Who are you."
      />
      {babies.length ? (
        <>
          <Text variant="bodyStrong">{babies.length > 1 ? 'Your babies' : 'Your baby'}</Text>
          <Card style={styles.list}>
            {babies.map((b) => (
              <ListRow
                key={b.id}
                icon="happy"
                title={b.nickname}
                subtitle={`Born ${formatDate(b.birth_date)}`}
                onPress={() => router.push({ pathname: '/care/baby', params: { id: b.id } })}
              />
            ))}
            <ListRow icon="add" iconTone="accent" title="Add another baby" subtitle="For twins or more" onPress={() => router.push('/care/baby')} />
          </Card>
        </>
      ) : paused ? (
        <Card style={styles.card}>
          <Text variant="bodyStrong">The pregnancy view is hidden</Text>
          <Text variant="small" tone="muted">
            Everything you saved is still here.
          </Text>
          <Button label="Show it again" icon="eye" variant="secondary" onPress={() => void pause()} />
        </Card>
      ) : (
        <>
          <View style={styles.row}>
            <Text variant="bodyStrong" style={styles.flex}>
              Due date
            </Text>
            <HelpTip
              id="edit-due"
              title="When to change this"
              body="If your doctor gives you a new due date after a scan, update it here. All week counts and reminders follow automatically."
            />
          </View>
          <DateField label="Due date" value={dueDate} onChange={setDueDate} minimumDate={bounds.min} maximumDate={bounds.max} />
          {p ? (
            <Card tone="secondary">
              <Text variant="bodyStrong">
                {p.daysToGo >= 0 ? `Week ${p.weeks}${p.days ? ` + ${p.days} days` : ''} · ${p.daysToGo} days to go` : 'Due date has passed'}
              </Text>
            </Card>
          ) : null}
          <Button label="Baby is here!" icon="heart" variant="secondary" onPress={() => router.push('/care/baby')} />
          {pregnancy ? <Button label="Hide the pregnancy view" icon="eye-off" variant="ghost" size="md" onPress={() => void pause()} /> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  list: { padding: space.xs },
  card: { gap: space.md },
  flex: { flex: 1 },
});
