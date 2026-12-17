import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { LookPicker } from '@/components/looks/LookPicker';
import { ScreenStylePicker } from '@/components/looks/ScreenStylePicker';
import { Card, ListRow, Screen, Segmented, showToast, Text } from '@/components/ui';
import { useAccount } from '@/features/account/useAccount';
import { useBoot } from '@/features/app/boot';
import { emailUs } from '@/features/app/contact';
import { setUsageStats, track, usageConfigured } from '@/features/analytics/usage';
import { stageOf, useHousehold } from '@/features/household/repo';
import { authenticate, canUseAppLock } from '@/features/lock/lock';
import { roleLabel } from '@/features/people/roles';
import { usePlan } from '@/features/plan/store';
import { CONTACT_EMAIL } from '@/features/privacy/notice';
import { useDataActions } from '@/features/privacy/useDataActions';
import { refreshReminders } from '@/features/reminders/reminders';
import { useSettings, type ThemePref } from '@/features/settings/store';
import { formatDate } from '@/lib/dates';
import { requestReminderPermission } from '@/lib/notifications';
import { useSync } from '@/sync/store';
import { syncConfigured } from '@/sync/supabase';
import { space } from '@/theme/tokens';

export default function More() {
  const { data } = useHousehold();
  const stage = stageOf(data);
  const expecting = stage === 'pregnant';
  const settings = useSettings();
  const encrypted = useBoot((s) => s.encrypted);
  const syncStatus = useSync((s) => s.status);
  const syncError = useSync((s) => s.error);
  const email = useSync((s) => s.email);
  const account = useAccount();
  const plan = usePlan();
  const { exporting, onExport, onDelete } = useDataActions();

  useTour('more', [
    {
      target: 'more.family',
      icon: 'people',
      title: 'Your details',
      body: 'Change your nickname or due date here, and tell the app when baby has arrived.',
    },
    {
      target: 'more.data',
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
      showToast(on ? 'App lock is on' : 'App lock is off', on ? 'lock-closed' : 'lock-open');
    }
  };

  const toggleReminders = async (on: boolean) => {
    if (on) {
      const ok = await requestReminderPermission();
      if (!ok) {
        Alert.alert('Notifications are off', 'Allow notifications for Little Steps in your phone’s Settings → Apps to get reminders.');
        return;
      }
    }
    await settings.set('remindersEnabled', on);
    track('setting_changed', { setting: 'reminders', on });
    await refreshReminders();
  };

  return (
    <Screen>
      <Text variant="title">More</Text>

      <Section title="Your family">
        <CoachTarget id="more.family">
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
        </CoachTarget>
        {expecting || stage === 'parent' ? (
          <>
            <ListRow
              icon="person"
              iconTone="secondary"
              title="Who are you?"
              subtitle={
                [settings.myName, settings.role ? roleLabel(settings.role, expecting) : null].filter(Boolean).join(' · ') ||
                (expecting ? 'Your name, and mom-to-be, dad-to-be or parent-to-be' : 'Your name, and mom, dad or parent')
              }
              onPress={() => router.push('/settings/role')}
            />
            <ListRow icon="heart" title="Names together" subtitle="Swipe until you both love one" onPress={() => router.push('/care/names')} />
            <ListRow icon="mail" iconTone="accent" title="Letters to baby" subtitle="To read together one day" onPress={() => router.push('/care/letters')} />
          </>
        ) : null}
        {expecting ? (
          <ListRow icon="rocket" iconTone="secondary" title="Ready for the day" subtitle="Timer, hospital, bag and who to call" onPress={() => router.push('/care/ready')} />
        ) : null}
      </Section>

      <Section title="For you">
        <ListRow icon="heart-circle" title="Mood journal" subtitle="Only on this phone, only for you" onPress={() => router.push('/care/journal')} />
        <ListRow
          icon="call"
          iconTone="secondary"
          title="Help numbers"
          subtitle="Emergency, ambulance, someone to talk to"
          onPress={() => router.push('/care/help')}
        />
        {data?.children.length && data.pregnancy ? (
          <ListRow icon="timer" iconTone="accent" title="Contraction history" onPress={() => router.push('/care/contractions')} />
        ) : null}
      </Section>

      {syncStatus !== 'unconfigured' ? (
        <Section title="Account & partner">
          <ListRow
            icon="person-circle"
            title={account.phase === 'signed_in' ? 'Your account' : 'Create your free account'}
            subtitle={
              account.phase === 'signed_in'
                ? (email ?? 'Signed in')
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
                    ? 'Free'
                    : 'Everything is open'
            }
            onPress={() => router.push('/settings/plan')}
          />
          <ListRow
            icon={syncStatus === 'on' ? 'cloud-done' : 'cloud-outline'}
            iconTone="accent"
            title="Backup & partner sync"
            subtitle={
              syncStatus === 'on'
                ? syncError
                  ? 'Needs attention'
                  : 'On · end-to-end encrypted'
                : 'Off · share with your partner\'s phone'
            }
            onPress={() => router.push('/settings/sync')}
          />
          <ListRow
            icon="people-circle"
            iconTone="secondary"
            title="Family circle"
            subtitle="Grandparents and family follow along, read-only"
            onPress={() => router.push('/settings/circle')}
          />
        </Section>
      ) : null}

      <Section title="Theme">
        <View style={styles.pad}>
          <LookPicker />
          <Text variant="small" tone="muted">
            Only changes this phone, so you can each pick your own.
          </Text>
        </View>
      </Section>

      <Section title="Screen styles">
        <View style={styles.pad}>
          <ScreenStylePicker />
          <Text variant="small" tone="muted">
            Only the look changes. Everything you logged stays the same, and you can switch back any time.
          </Text>
        </View>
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
          title="Reminders"
          subtitle="Visits, vaccines and weekly notes"
          toggle={{ value: settings.remindersEnabled, onChange: (v) => void toggleReminders(v) }}
        />
        {data?.children.length ? (
          <ListRow icon="heart" title="Baby reminders" subtitle="Feeds, and kind notes to add details" onPress={() => router.push('/care/baby-reminders')} />
        ) : null}
      </Section>

      <Section title="Help">
        <ListRow
          icon="bulb"
          iconTone="accent"
          title="Show tips again"
          subtitle="Replay the guided tips on every screen"
          onPress={async () => {
            await settings.resetTips();
            track('tips_replayed');
            showToast('Tips will show again as you explore', 'bulb');
            router.navigate('/');
          }}
        />
        {syncConfigured ? (
          <ListRow icon="bulb" iconTone="secondary" title="Suggest an idea" subtitle="Tell us what to build next" onPress={() => router.push('/settings/suggest')} />
        ) : null}
        <ListRow icon="mail" title="Write to us" subtitle={CONTACT_EMAIL} onPress={emailUs} />
      </Section>

      <CoachTarget id="more.data">
        <Section title="Your data">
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
          <ListRow icon="trash" title="Delete everything" subtitle="Erase all data from this phone" onPress={onDelete} danger />
        </Section>
      </CoachTarget>

      <Text variant="small" tone="muted" align="center">
        Little Steps {Constants.expoConfig?.version ?? ''} · {encrypted ? 'Encrypted storage on' : 'Dev build: storage not encrypted'}
        {'\n'}A diary, not medical advice. Ask your doctor or midwife.
        {'\n'}Made with care for your family 💗
      </Text>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="label" tone="muted" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </Text>
      <Card style={styles.card}>{children}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  sectionTitle: { marginLeft: space.sm },
  card: { padding: space.xs },
  pad: { padding: space.md, gap: space.sm },
});
