import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { LookPicker } from '@/components/looks/LookPicker';
import { StepDots } from '@/components/StepDots';
import { Button, Card, ListRow, Screen, Text, TextField } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { track } from '@/features/analytics/usage';
import { welcomeBaby } from '@/features/baby/welcome';
import { useOnboardingDraft } from '@/features/app/onboardingDraft';
import { dueDateFromLmp } from '@/features/household/pregnancy';
import { createHousehold, stageOf, useHousehold } from '@/features/household/repo';
import { chooseRole } from '@/features/people/repo';
import { RolePicker } from '@/features/people/RolePicker';
import type { Role } from '@/features/people/roles';
import { authenticate, canUseAppLock } from '@/features/lock/lock';
import { refreshReminders } from '@/features/reminders/reminders';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { requestReminderPermission } from '@/lib/notifications';
import { syncConfigured } from '@/sync/supabase';
import { space } from '@/theme/tokens';

/**
 * The last step on every phone. A new family is created here; a parent who joined by QR already has the family,
 * so only their own things are asked: their name, who they are, reminders and app lock.
 */
export default function FinishStep() {
  const draft = useOnboardingDraft();
  const setSetting = useSettings((s) => s.set);
  const savedName = useSettings((s) => s.myName);
  const refreshGate = useBoot((s) => s.refreshGate);
  const joined = useBoot((s) => s.hasHousehold);
  const [name, setName] = useState(savedName ?? '');
  const [role, setRole] = useState<Role | null>(null);
  const { data: family } = useHousehold();
  // A joining parent sees their family's real stage; a new family the one just chosen.
  const parent = joined ? stageOf(family) === 'parent' : draft.stage === 'parent';
  const [reminders, setReminders] = useState(true);
  const [lock, setLock] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleLock = async (on: boolean) => {
    if (!on) return setLock(false);
    if (!(await canUseAppLock())) {
      Alert.alert(
        'Set a screen lock first',
        'To use app lock, add a fingerprint, face unlock or PIN in your phone’s Settings → Security. You can turn app lock on later from More.'
      );
      return;
    }
    if (await authenticate('Confirm it’s you')) setLock(true);
  };

  const start = async () => {
    setSaving(true);
    try {
      if (joined) {
        // The family came from the partner's phone: nothing to create.
      } else if (draft.stage === 'parent') {
        const { childId } = await createHousehold({ nickname: draft.nickname, baby: { nickname: draft.babyName, birthDate: draft.birthDate! } });
        await welcomeBaby(childId!, draft.vaccines, true);
      } else {
        await createHousehold({
          nickname: draft.nickname,
          dueDate: draft.dateMode === 'due' ? draft.dueDate! : dueDateFromLmp(draft.lmpDate!),
          lmpDate: draft.dateMode === 'lmp' ? draft.lmpDate : null,
        });
      }
      let remindersOn = false;
      if (reminders) {
        remindersOn = await requestReminderPermission();
      }
      await setSetting('remindersEnabled', remindersOn);
      // A new phone starts with the suggested set; Profile → Notifications changes it.
      if (remindersOn) await setSetting('notifyChoice', 'suggested');
      await refreshReminders();
      await setSetting('appLock', lock);
      // Who this phone belongs to. Joining parents chose a role above, already saved; a new family saves it now.
      if (!joined && role) await chooseRole(role, true);
      if (!joined && role) await setSetting('roleAsked', true);
      await setSetting('myName', name.trim() || null);
      await setSetting('nameAsked', true);
      haptic.success();
      track('setup_finished');
      await refreshGate();
      await setSetting('aboutPending', false); // switches the app to the main tabs
    } catch (e) {
      setSaving(false);
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen footer={<Button label="Start using Little Steps" icon="heart" loading={saving} onPress={start} />}>
      <StepDots step={syncConfigured ? 4 : 3} total={syncConfigured ? 4 : 3} />
      <View style={styles.head}>
        <Text variant="title">{joined ? 'Welcome to the family' : 'Almost there'}</Text>
        <Text tone="muted">
          {joined
            ? 'Your family’s details came from your partner’s phone. Now a little about you, on this phone.'
            : 'A little about you, a look and two optional extras. You can change them any time in your profile.'}
        </Text>
      </View>

      <Card style={styles.about}>
        <Text variant="heading">About you</Text>
        <TextField
          label="What should we call you?"
          placeholder="Your first name or a nickname"
          value={name}
          onChangeText={setName}
          maxLength={40}
          autoCapitalize="words"
          hint="For your greeting on Today. It stays on this phone."
        />
        <Text variant="bodyStrong">Who are you?</Text>
        {joined ? (
          <RolePicker expecting={!parent} />
        ) : (
          <RolePicker expecting={!parent} value={role} onPick={setRole} />
        )}
        <Text variant="small" tone="muted">
          It only changes what you see first. You can both do everything.
        </Text>
      </Card>

      <LookPicker />

      <Card style={styles.card}>
        <ListRow
          icon="notifications"
          title="Gentle reminders"
          subtitle={
            parent
              ? 'For your visits and baby’s vaccine dates.'
              : 'A note when each new week begins, and for your visits and vaccines.'
          }
          toggle={{ value: reminders, onChange: setReminders }}
        />
      </Card>
      <Card style={styles.card}>
        <ListRow
          icon="finger-print"
          iconTone="secondary"
          title="App lock"
          subtitle="Ask for your fingerprint, face or PIN when opening the app."
          toggle={{ value: lock, onChange: (v) => void toggleLock(v) }}
        />
      </Card>

      <Card tone="accent">
        <Text variant="bodyStrong">A friendly reminder</Text>
        <Text variant="small" tone="muted">
          Little Steps helps you keep track. It doesn’t give medical advice, so always follow your doctor or midwife.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.sm },
  card: { padding: space.xs },
  about: { gap: space.md },
});
