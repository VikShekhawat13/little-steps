import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { Card, ListRow, Screen, Section, Segmented, showToast, Text } from '@/components/ui';
import { useAccount } from '@/features/account/useAccount';
import { setUsageStats, track, usageConfigured } from '@/features/analytics/usage';
import { stageOf, switchBackToPregnancy, useHousehold } from '@/features/household/repo';
import { authenticate, canUseAppLock } from '@/features/lock/lock';
import { roleLabel } from '@/features/people/roles';
import { FamilyCard } from '@/features/plan/FamilyCard';
import { usePlan } from '@/features/plan/store';
import { useDataActions } from '@/features/privacy/useDataActions';
import { refreshReminders } from '@/features/reminders/reminders';
import { useSettings, type ThemePref } from '@/features/settings/store';
import { confirm } from '@/lib/confirm';
import { formatDate } from '@/lib/dates';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';

/** The profile: you, your family, the look, preferences and your data. Opens from the picture on every tab. */
export default function Profile() {
  const { data } = useHousehold();
  const stage = stageOf(data);
  const expecting = stage === 'pregnant';
  const settings = useSettings();
  const syncStatus = useSync((s) => s.status);
  const syncError = useSync((s) => s.error);
  const email = useSync((s) => s.email);
  const account = useAccount();
  const plan = usePlan();
  const { exporting, onExport, onDelete } = useDataActions();
  const online = syncStatus !== 'unconfigured';

  useTour('profile', [
    {
      target: 'profile.family',
      icon: 'people',
      title: 'Your family',
      body: 'Change the due date, tell the app when baby has arrived, and invite your partner or grandparents.',
    },
    {
      target: 'profile.data',
      icon: 'shield-checkmark',
      title: 'You’re in control',
      body: 'Export a full copy of your data, read exactly what is stored, or delete everything. No questions asked.',
    },
  ]);

  const toggleLock = async (on: boolean) => {
    if (on && !(await canUseAppLock())) {
      Alert.alert('Set a screen lock first', 'Add a fingerprint, face unlock or PIN in your phone’s Settings → Security, then try again.');
      return;
    }
    if (await authenticate(on ? 'Turn on app lock' : 'Turn off app lock')) {
      await settings.set('appLock', on);
      track('setting_changed', { setting: 'app_lock', on });
      // Notifications lose or get back their buttons.
      void refreshReminders();
      showToast(on ? 'App lock is on' : 'App lock is off', on ? 'lock-closed' : 'lock-open');
    }
  };

  const switchBack = async () => {
    const ok = await confirm({
      title: 'Back to the pregnancy view?',
      message:
        'Both parents’ phones switch back, and so does what your family circle sees. Baby’s details and everything you logged are kept, and return when you tap “Baby is here” again.',
      confirmLabel: 'Switch back',
    });
    if (!ok) return;
    await switchBackToPregnancy();
    showToast('Back to the pregnancy view', 'heart');
    router.dismissTo('/');
  };

  const role = settings.role ? roleLabel(settings.role, expecting) : null;

  return (
    <Screen noTopInset>
      <Card style={styles.me}>
        <Pressable accessibilityRole="button" accessibilityLabel="Change your picture" onPress={() => router.push('/settings/picture')} style={styles.picture}>
          <Avatar size={76} />
          <Text variant="small" tone="primary">
            Change
          </Text>
        </Pressable>
        <View style={styles.flex}>
          <Text variant="title">{settings.myName || 'Your profile'}</Text>
          {role ? <Text tone="muted">{role}</Text> : null}
          {email ? (
            <Text variant="small" tone="muted">
              {email}
            </Text>
          ) : null}
        </View>
      </Card>

      {online ? (
        <Card style={styles.card}>
          <ListRow
            icon="person-circle"
            title={account.phase === 'signed_in' ? 'Your account' : 'Create your free account'}
            subtitle={
              account.phase === 'signed_in'
                ? 'Sign out, or delete the account'
                : account.phase === 'trial'
                  ? `Try the app without one for ${account.daysLeft} more day${account.daysLeft === 1 ? '' : 's'}`
                  : undefined
            }
            onPress={() => router.push('/settings/account')}
          />
          <ListRow
            icon={plan.source === 'gift' ? 'gift' : 'sparkles'}
            iconTone="secondary"
            title="Your plan"
            subtitle={
              plan.source === 'gift'
                ? 'Family plan, a gift'
                : plan.source === 'trial'
                  ? `Trying the Family plan, ${plan.daysLeft} more day${plan.daysLeft === 1 ? '' : 's'}`
                  : plan.limited
                    ? plan.family
                      ? 'Family plan'
                      : 'Free'
                    : 'Everything is open'
            }
            onPress={() => router.push('/settings/plan')}
          />
        </Card>
      ) : null}
      <FamilyCard />

      <CoachTarget id="profile.family">
        <Section title="Your family">
          <ListRow
            icon="people"
            title={data?.household?.nickname ?? 'Family'}
            subtitle={
              data?.children.length
                ? data.children.map((x) => x.nickname).join(' & ')
                : data?.pregnancy?.status === 'active'
                  ? `Due ${formatDate(data.pregnancy.due_date, { weekday: true })}`
                  : undefined
            }
            onPress={() => router.push('/settings/family')}
          />
          {expecting || stage === 'parent' ? (
            <ListRow
              icon="person"
              iconTone="secondary"
              title="Who are you?"
              subtitle={
                [settings.myName, role].filter(Boolean).join(' · ') ||
                (expecting ? 'Your name, and mom-to-be, dad-to-be or parent-to-be' : 'Your name, and mom, dad or parent')
              }
              onPress={() => router.push('/settings/role')}
            />
          ) : null}
          {expecting ? (
            <ListRow icon="happy" iconTone="accent" title="Baby is here" subtitle="Switch the app to baby mode, for both of you" onPress={() => router.push('/care/baby')} />
          ) : stage === 'parent' && data?.pregnancy ? (
            <ListRow icon="arrow-undo" iconTone="accent" title="Back to the pregnancy view" subtitle="Switched too early? Nothing is deleted" onPress={() => void switchBack()} />
          ) : null}
          {online ? (
            <>
              <ListRow icon="heart-half" title="Partner" subtitle="Invite, remove, or leave this family" onPress={() => router.push('/settings/partner')} />
              <ListRow
                icon="people-circle"
                iconTone="accent"
                title="Family circle"
                subtitle="Grandparents and family follow along, read-only"
                onPress={() => router.push('/settings/circle')}
              />
            </>
          ) : null}
        </Section>
      </CoachTarget>

      <Section title="Look">
        <ListRow icon="color-palette" iconTone="accent" title="Themes & screen styles" subtitle="Make the app yours, on this phone" onPress={() => router.push('/settings/look')} />
      </Section>

      <Section title="Preferences">
        <View style={styles.pad}>
          <Text variant="small" tone="muted">
            Light or dark
          </Text>
          <Segmented<ThemePref>
            accessibilityLabel="Light or dark"
            value={settings.theme}
            onChange={(v) => void settings.set('theme', v)}
            options={[
              { value: 'system', label: 'Auto' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </View>
        <ListRow
          icon="finger-print"
          iconTone="secondary"
          title="App lock"
          subtitle="Fingerprint, face or PIN to open"
          toggle={{ value: settings.appLock, onChange: (v) => void toggleLock(v) }}
        />
        <ListRow
          icon="notifications"
          title="Notifications"
          subtitle={settings.remindersEnabled ? 'Visits, baby care, the night diary and more' : 'Off'}
          onPress={() => router.push('/settings/notifications')}
        />
      </Section>

      <CoachTarget id="profile.data">
        <Section title="Your data">
          {online ? (
            <ListRow
              icon={syncStatus === 'on' ? 'cloud-done' : 'cloud-outline'}
              iconTone="accent"
              title="Backup & recovery code"
              subtitle={syncStatus === 'on' ? (syncError ? 'Needs attention' : 'On · end-to-end encrypted') : 'Off · needed to share with your partner'}
              onPress={() => router.push('/settings/sync')}
            />
          ) : null}
          <ListRow
            icon="download"
            iconTone="accent"
            title={exporting ? 'Preparing export…' : 'Export my data'}
            subtitle="A complete copy as a file"
            onPress={exporting ? undefined : onExport}
          />
          <ListRow
            icon="shield-checkmark"
            iconTone="accent"
            title="Privacy & consent"
            subtitle="What is stored and why"
            onPress={() => router.push('/settings/privacy')}
          />
          {usageConfigured ? (
            <ListRow
              icon="bar-chart"
              iconTone="secondary"
              title="Share anonymous usage statistics"
              subtitle="Which screens you use and for how long. Never what you write"
              toggle={{ value: settings.usageStats, onChange: (v) => void setUsageStats(v) }}
            />
          ) : null}
          <ListRow
            icon="trash"
            title="Delete everything"
            subtitle={syncStatus === 'on' ? 'For the entire family and family circle' : 'Erase all data from this phone'}
            onPress={onDelete}
            danger
          />
        </Section>
      </CoachTarget>
    </Screen>
  );
}

const styles = StyleSheet.create({
  me: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  picture: { alignItems: 'center', gap: space.xs },
  flex: { flex: 1 },
  card: { padding: space.xs },
  pad: { padding: space.md, gap: space.sm },
});
