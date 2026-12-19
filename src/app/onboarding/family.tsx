import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { HelpTip } from '@/components/coachmarks/Coachmarks';
import { StepDots } from '@/components/StepDots';
import { Button, Card, DateField, Screen, Segmented, Text, TextField } from '@/components/ui';
import { VaccinePicker } from '@/features/baby/VaccinePicker';
import { useOnboardingDraft } from '@/features/app/onboardingDraft';
import { oldestBirthDate } from '@/features/household/child';
import { useSettings } from '@/features/settings/store';
import { dueDateBounds, dueDateFromLmp, pregnancyProgress } from '@/features/household/pregnancy';
import { addDays, formatDate, today } from '@/lib/dates';
import { syncConfigured } from '@/sync/supabase';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function FamilyStep() {
  const { c } = useTheme();
  const { stage, nickname, dateMode, dueDate, lmpDate, babyName, birthDate, vaccines, update } = useOnboardingDraft();
  const parent = stage === 'parent';
  const now = today();
  const bounds = dueDateBounds(now);

  const effectiveDue = dateMode === 'due' ? dueDate : lmpDate ? dueDateFromLmp(lmpDate) : null;
  const progress = effectiveDue ? pregnancyProgress(effectiveDue, now) : null;
  const canContinue = nickname.trim().length > 0 && (parent ? babyName.trim().length > 0 && birthDate != null : effectiveDue != null);

  return (
    <Screen
      footer={
        <Button
          label="Continue"
          icon="arrow-forward"
          disabled={!canContinue}
          onPress={() => router.push('/onboarding/finish')}
        />
      }
    >
      <StepDots step={syncConfigured ? 3 : 2} total={syncConfigured ? 4 : 3} />
      <View style={styles.head}>
        <Text variant="title">Tell us a little</Text>
        <Text tone="muted">A few things, so the app shows what you need right now.</Text>
      </View>
      {syncConfigured ? (
        <Card
          onPress={() => void useSettings.getState().set('onboardingPath', 'join').then(() => router.push('/onboarding/join'))}
          style={styles.preview} accessibilityLabel="My partner already uses Little Steps. Join their family.">
          <Ionicons name="people" size={22} color={c.primary} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">Partner already set up?</Text>
            <Text variant="small" tone="muted">
              Join their family instead, by scanning their invite code.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
        </Card>
      ) : null}

      <TextField
        label="Your family’s nickname"
        placeholder="e.g. Team Bump, The Sharmas"
        value={nickname}
        onChangeText={(t) => update({ nickname: t })}
        maxLength={40}
        autoCapitalize="words"
        returnKeyType="done"
        hint="Shared with your partner’s phone. You’ll add your own name next."
      />

      <View style={styles.head}>
        <Text variant="bodyStrong">Where are you right now?</Text>
        <Segmented
          accessibilityLabel="Where are you right now?"
          value={stage}
          onChange={(v) => update({ stage: v })}
          options={[
            { value: 'pregnant', label: 'We’re expecting' },
            { value: 'parent', label: 'Our baby is here' },
          ]}
        />
      </View>

      {parent ? (
        <>
          <TextField
            label="What do you call baby?"
            placeholder="A nickname is fine"
            value={babyName}
            onChangeText={(t) => update({ babyName: t })}
            maxLength={40}
            autoCapitalize="words"
            hint="Twins? Add the other one later in Profile → Your family."
          />
          <DateField label="Birth date" value={birthDate} onChange={(d) => update({ birthDate: d })} minimumDate={oldestBirthDate()} maximumDate={now} />
          <VaccinePicker value={vaccines} onChange={(v) => update({ vaccines: v })} />
        </>
      ) : (
        <>
          <View style={styles.labelRow}>
            <Text variant="bodyStrong" style={styles.flex}>
              When is baby due?
            </Text>
            <HelpTip
              id="due-date"
              title="Not sure of the due date?"
              body="Your doctor usually gives it after the first scan. If you don’t have it, choose “First day of last period” and we’ll work it out (40 weeks from that day). You can change it any time in More."
            />
          </View>
          <Segmented
            accessibilityLabel="How do you want to enter the date?"
            value={dateMode}
            onChange={(v) => update({ dateMode: v })}
            options={[
              { value: 'due', label: 'I know the due date' },
              { value: 'lmp', label: 'Last period date' },
            ]}
          />
          {dateMode === 'due' ? (
            <DateField
              label="Due date"
              value={dueDate}
              onChange={(d) => update({ dueDate: d })}
              minimumDate={bounds.min}
              maximumDate={bounds.max}
            />
          ) : (
            <DateField
              label="First day of your last period"
              value={lmpDate}
              onChange={(d) => update({ lmpDate: d })}
              minimumDate={addDays(bounds.min, -280)}
              maximumDate={now}
            />
          )}

          {progress && effectiveDue ? (
            <Card tone="secondary" style={styles.preview}>
              <Ionicons name="sparkles" size={22} color={c.secondary} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">
                  {progress.daysToGo >= 0
                    ? `You’re ${progress.weeks} weeks${progress.days ? ` ${progress.days} days` : ''} along`
                    : 'Your due date has passed'}
                </Text>
                <Text variant="small" tone="muted">
                  Due {formatDate(effectiveDue, { weekday: true })}
                  {progress.daysToGo >= 0 ? ` · ${progress.daysToGo} days to go` : ''}
                </Text>
              </View>
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
