import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { HelpTip } from '@/components/coachmarks/Coachmarks';
import { Button, Card, DateField, Screen, showToast, Text, TextField } from '@/components/ui';
import { dueDateBounds, pregnancyProgress } from '@/features/household/pregnancy';
import {
  updateHouseholdNickname,
  updatePregnancyDates,
  useHousehold,
  type Household,
  type Pregnancy,
} from '@/features/household/repo';
import { useSettings } from '@/features/settings/store';
import { today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { scheduleWeeklyNotes } from '@/lib/notifications';
import { space } from '@/theme/tokens';

export default function FamilySettings() {
  const { data } = useHousehold();
  if (!data?.household || !data.pregnancy) return <Screen noTopInset>{null}</Screen>;
  return <FamilyForm household={data.household} pregnancy={data.pregnancy} />;
}

function FamilyForm({ household, pregnancy }: { household: Household; pregnancy: Pregnancy }) {
  const remindersEnabled = useSettings((s) => s.remindersEnabled);
  const [nickname, setNickname] = useState(household.nickname);
  const [dueDate, setDueDate] = useState(pregnancy.due_date);
  const [saving, setSaving] = useState(false);

  const bounds = dueDateBounds(today());
  const p = pregnancyProgress(dueDate, today());

  const save = async () => {
    setSaving(true);
    try {
      if (nickname.trim() !== household.nickname) await updateHouseholdNickname(household.id, nickname);
      if (dueDate !== pregnancy.due_date) {
        // A directly entered due date replaces any period-based estimate.
        await updatePregnancyDates(pregnancy.id, dueDate, null);
        if (remindersEnabled) await scheduleWeeklyNotes(dueDate);
      }
      haptic.success();
      showToast('Saved', 'checkmark-circle');
      router.back();
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      noTopInset
      footer={<Button label="Save changes" icon="checkmark" disabled={!nickname.trim()} loading={saving} onPress={save} />}
    >
      <TextField label="Nickname" value={nickname} onChangeText={setNickname} maxLength={40} autoCapitalize="words" />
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
      <Card tone="secondary">
        <Text variant="bodyStrong">
          {p.daysToGo >= 0 ? `Week ${p.weeks}${p.days ? ` + ${p.days} days` : ''} · ${p.daysToGo} days to go` : 'Due date has passed'}
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: -space.sm },
  flex: { flex: 1 },
});
