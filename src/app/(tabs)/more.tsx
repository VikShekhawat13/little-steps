import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { LookPicker } from '@/components/looks/LookPicker';
import { Card, ListRow, Screen, Segmented, showToast, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { setUsageStats, track, usageConfigured } from '@/features/analytics/usage';
import { useHousehold } from '@/features/household/repo';
import { authenticate, canUseAppLock } from '@/features/lock/lock';
import { exportAllData } from '@/features/privacy/repo';
import { refreshReminders } from '@/features/reminders/reminders';
import { useSettings, type ThemePref } from '@/features/settings/store';
import { formatDate } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { requestReminderPermission } from '@/lib/notifications';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';

export default function More() {
  const { data } = useHousehold();
  const settings = useSettings();
  const encrypted = useBoot((s) => s.encrypted);
  const wipe = useBoot((s) => s.wipe);
  const syncStatus = useSync((s) => s.status);
  const syncError = useSync((s) => s.error);
  const syncOn = syncStatus === 'on';
  const [exporting, setExporting] = useState(false);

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

  const onExport = async () => {
    Alert.alert(
      'Export your data',
      'This creates a readable file with everything you have entered. The file itself is not encrypted, so save it somewhere private.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Export',
          onPress: async () => {
            setExporting(true);
            try {
              await exportAllData();
              track('export_made');
            } catch (e) {
              Alert.alert('Export failed', e instanceof Error ? e.message : String(e));
            } finally {
              setExporting(false);
            }
          },
        },
      ]
    );
  };

  const onDelete = () => {
    haptic.warning();
    Alert.alert(
      'Delete everything?',
      syncOn
        ? 'This permanently erases all your Little Steps data and settings from this phone, deletes your family’s cloud copy and your sign-in. Your partner’s phone keeps its own data. It cannot be undone. Export first if you want a copy.'
        : 'This permanently erases all your Little Steps data and settings from this phone. It cannot be undone. Export first if you want a copy.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            if (settings.appLock && !(await authenticate('Confirm deletion'))) return;
            try {
              await wipe();
            } catch (e) {
              Alert.alert(
                'Couldn’t delete the cloud copy',
                `${e instanceof Error ? e.message : String(e)}\n\nNothing was deleted. Connect to the internet and try again.`
              );
            }
          },
        },
      ]
    );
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
        <Section title="Partner sync">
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
              subtitle="Helps improve the app. Never your entries, dates or baby details"
              toggle={{ value: settings.usageStats, onChange: (v) => void setUsageStats(v) }}
            />
          ) : null}
          <ListRow icon="trash" title="Delete everything" subtitle="Erase all data from this phone" onPress={onDelete} danger />
        </Section>
      </CoachTarget>

      <Text variant="small" tone="muted" align="center">
        Little Steps {Constants.expoConfig?.version ?? ''} · {encrypted ? 'Encrypted storage on' : 'Dev build: storage not encrypted'}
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
