import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Checkbox } from '@/components/Checkbox';
import { Button, Card, Screen, Text } from '@/components/ui';
import { track } from '@/features/analytics/usage';
import { formatRecoveryCode } from '@/crypto/codes';
import { getFamilyKey } from '@/crypto/familyKey';
import { authenticate } from '@/features/lock/lock';
import { useSettings } from '@/features/settings/store';
import { EmailSignIn } from '@/features/sync/EmailSignIn';
import { SyncNotice } from '@/features/sync/SyncNotice';
import { confirm } from '@/lib/confirm';
import { formatTime, relativeDay } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function SyncSettings() {
  const { c } = useTheme();
  const appLock = useSettings((s) => s.appLock);
  const s = useSync();
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<string | null>(null);

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const showRecovery = () =>
    run('recovery', async () => {
      if (appLock && !(await authenticate('Show recovery code'))) return;
      const key = await getFamilyKey();
      if (!key) throw new Error('This phone doesn’t have the family key.');
      setRecovery(formatRecoveryCode(key));
    });

  if (s.status === 'unconfigured') {
    return (
      <Screen noTopInset>
        <Text tone="muted">Backup & partner sync isn’t set up in this build of the app.</Text>
      </Screen>
    );
  }

  if (s.status === 'signed_out') {
    return (
      <Screen noTopInset>
        <Text tone="muted">Keep both parents’ phones in step and get an encrypted backup. Optional, and off until you turn it on.</Text>
        <SyncNotice />
        <EmailSignIn />
      </Screen>
    );
  }

  if (s.status === 'signed_in') {
    return (
      <Screen noTopInset>
        <Text variant="title">Turn on sync</Text>
        {s.email ? <Text tone="muted">Signed in as {s.email}</Text> : null}
        {s.error ? <Text tone="danger">{s.error}</Text> : null}
        <SyncNotice />
        <Checkbox checked={agreed} onChange={setAgreed} label="I agree to an encrypted copy of my family’s data being kept in the cloud as described above." />
        <Button
          label="Turn on sync"
          icon="cloud-upload"
          disabled={!agreed}
          loading={busy === 'on'}
          onPress={() =>
            void run('on', async () => {
              await s.turnOn();
              track('sync_turned_on');
              haptic.success();
              await showRecovery();
            })
          }
        />
        <Button label="My partner already uses sync: join their family" variant="secondary" icon="people" onPress={() => router.push('/settings/join')} />
        {error ? <Text tone="danger">{error}</Text> : null}
        <Button label="Sign out" variant="ghost" onPress={() => void run('out', s.signOut)} />
      </Screen>
    );
  }

  const last = s.lastSyncedAt ? `${relativeDay(s.lastSyncedAt)}, ${formatTime(s.lastSyncedAt)}` : 'not yet';

  return (
    <Screen noTopInset>
      <Card tone="accent" style={styles.row}>
        {s.syncing ? <ActivityIndicator color={c.accent} /> : <Ionicons name={s.error ? 'cloud-offline' : 'cloud-done'} size={28} color={s.error ? c.warning : c.accent} />}
        <View style={styles.flex}>
          <Text variant="bodyStrong">{s.syncing ? 'Syncing…' : 'Sync is on'}</Text>
          <Text variant="small" tone="muted">
            Last synced {last}
            {s.pending ? ` · ${s.pending} change${s.pending === 1 ? '' : 's'} waiting` : ''}
          </Text>
          {s.email ? (
            <Text variant="small" tone="muted">
              Signed in as {s.email}
            </Text>
          ) : null}
        </View>
      </Card>
      {s.error ? <Text tone="danger">{s.error}</Text> : null}
      <Button label="Sync now" icon="sync" variant="secondary" loading={s.syncing} onPress={() => void s.syncNow()} />

      <Text variant="heading">Your partner</Text>
      <Text tone="muted">Show a one-time code for your partner to scan in their Little Steps app. It works for 24 hours.</Text>
      <Button label="Invite partner" icon="qr-code" onPress={() => router.push('/settings/invite')} />

      <Text variant="heading">Recovery code</Text>
      <Text tone="muted">
        If you both lose your phones, this code is the only way to read the backup. Write it down and keep it somewhere safe. Nobody else, including us, can recover it.
      </Text>
      {recovery ? (
        <Card style={styles.code}>
          <Text variant="bodyStrong" selectable style={styles.mono}>
            {recovery}
          </Text>
          <Button label="Hide" variant="ghost" size="md" onPress={() => setRecovery(null)} />
        </Card>
      ) : (
        <Button label="Show recovery code" icon="key" variant="secondary" loading={busy === 'recovery'} onPress={() => void showRecovery()} />
      )}

      {error ? <Text tone="danger">{error}</Text> : null}

      <Text variant="heading">Stop syncing</Text>
      <Button
        label="Sign out on this phone"
        variant="ghost"
        icon="log-out"
        onPress={async () => {
          if (await confirm({ title: 'Sign out?', message: 'This phone stops syncing. Your data stays on this phone and in the cloud copy.', confirmLabel: 'Sign out' })) {
            void run('out', s.signOut);
          }
        }}
      />
      <Button
        label="Delete the cloud copy"
        variant="danger"
        icon="cloud-offline"
        loading={busy === 'delete'}
        onPress={async () => {
          if (
            await confirm({
              title: 'Delete the cloud copy?',
              message: 'This permanently deletes your family’s encrypted backup for both of you and stops syncing. Data on each phone is kept. It cannot be undone.',
              confirmLabel: 'Delete cloud copy',
              destructive: true,
            })
          ) {
            if (appLock && !(await authenticate('Confirm deletion'))) return;
            void run('delete', s.deleteCloudCopy);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: 2 },
  code: { gap: space.sm, alignItems: 'center' },
  mono: { fontFamily: 'monospace', letterSpacing: 1, textAlign: 'center', fontSize: 17, lineHeight: 28 },
});
