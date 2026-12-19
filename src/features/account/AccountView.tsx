import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ListRow, Text } from '@/components/ui';
import { stageOf, useHousehold } from '@/features/household/repo';
import { useDataActions } from '@/features/privacy/useDataActions';
import { TrialOffer } from '@/features/plan/TrialOffer';
import { EmailSignIn } from '@/features/sync/EmailSignIn';
import { confirm } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { giveOneMoreDay, useAccount } from './useAccount';

/** Create an account or sign in (it is the same step), and see or delete the account afterwards. */
export function AccountView() {
  const account = useAccount();
  if (account.phase === 'off') return <Text tone="muted">Accounts aren’t set up in this build of the app.</Text>;
  if (account.phase === 'signed_in') return <SignedIn />;
  return <SignUp needed={account.phase === 'needed'} daysLeft={account.phase === 'trial' ? account.daysLeft : null} />;
}

const points: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: 'cloud-done', text: 'Afterwards you can turn on an encrypted backup, in case this phone is lost' },
  { icon: 'people', text: 'Share everything with your partner by scanning a QR code' },
  { icon: 'lock-closed', text: 'What you write stays private. The account itself is only your email address' },
];

function SignUp({ needed, daysLeft }: { needed: boolean; daysLeft: number | null }) {
  const { c } = useTheme();
  const stage = stageOf(useHousehold().data);
  const [stuck, setStuck] = useState(false);
  const onStuck = useCallback(() => setStuck(true), []);
  const { exporting, onExport, onDelete } = useDataActions();

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text variant="title">{needed ? 'Keep going with a free account' : 'Create your free account'}</Text>
        <Text tone="muted">
          {needed
            ? 'Your first 5 days are over. Everything you saved is still on this phone; sign in with your email to carry on.'
            : `${daysLeft ? `You can use the app for ${daysLeft} more day${daysLeft === 1 ? '' : 's'} without one. ` : ''}It takes a minute and there is no password.`}
        </Text>
      </View>

      <Card style={styles.points}>
        {points.map((p) => (
          <View key={p.icon} style={styles.row}>
            <Ionicons name={p.icon} size={20} color={c.accent} />
            <Text variant="small" style={styles.flex}>
              {p.text}
            </Text>
          </View>
        ))}
      </Card>

      {/* From the gate: open the account screen on top, to offer the backup. From there: it changes by itself. */}
      <TrialOffer />
      <EmailSignIn onStuck={onStuck} onSignedIn={needed ? () => router.push('/settings/account') : undefined} />
      <Text variant="small" tone="muted">
        Already have an account? Enter the same email. We keep your address, the day you signed up, and in which weeks and with which version you
        used the app. Never for advertising.
      </Text>

      {needed && stuck ? (
        <Card tone="secondary" style={styles.points}>
          <Text variant="bodyStrong">Didn’t work?</Text>
          <Text variant="small">No problem. Carry on now, and we’ll ask again tomorrow.</Text>
          <Button label="Continue for today" variant="secondary" onPress={() => void giveOneMoreDay()} />
        </Card>
      ) : null}

      {needed ? (
        <>
          <Text variant="heading">Always open</Text>
          <Card style={styles.list}>
            {stage === 'pregnant' ? (
              <>
                <ListRow icon="timer" title="Time contractions" subtitle="Works without an account" onPress={() => router.push('/care/contractions')} />
                <ListRow icon="rocket" iconTone="secondary" title="Ready for the day" subtitle="Hospital, bag and who to call" onPress={() => router.push('/care/ready')} />
              </>
            ) : null}
            <ListRow icon="call" iconTone="secondary" title="Help numbers" subtitle="Emergency, ambulance, someone to talk to" onPress={() => router.push('/care/help')} />
            <ListRow
              icon="download"
              iconTone="accent"
              title={exporting ? 'Preparing export…' : 'Export my data'}
              subtitle="A complete copy as a file"
              onPress={exporting ? undefined : onExport}
            />
            <ListRow icon="shield-checkmark" iconTone="accent" title="Privacy & consent" onPress={() => router.push('/settings/privacy')} />
            <ListRow icon="trash" title="Delete everything" subtitle="Erase all data from this phone" onPress={onDelete} danger />
          </Card>
        </>
      ) : null}
    </View>
  );
}

function SignedIn() {
  const { c } = useTheme();
  const status = useSync((s) => s.status);
  const email = useSync((s) => s.email);
  const signOut = useSync((s) => s.signOut);
  const deleteAccount = useSync((s) => s.deleteAccount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Card tone="accent" style={styles.row}>
        <Ionicons name="checkmark-circle" size={28} color={c.accent} />
        <View style={styles.flex}>
          <Text variant="bodyStrong">You’re signed in</Text>
          {email ? (
            <Text variant="small" tone="muted">
              {email}
            </Text>
          ) : null}
        </View>
      </Card>
      <Button label="Go to Today" icon="home" onPress={() => router.dismissTo('/')} />

      <Text variant="heading">{status === 'on' ? 'Backup is on' : 'Next, if you like'}</Text>
      <Card style={styles.list}>
        {status === 'on' ? (
          <ListRow icon="cloud-done" iconTone="accent" title="Backup & recovery code" subtitle="Invite your partner, see your recovery code" onPress={() => router.push('/settings/sync')} />
        ) : (
          <>
            <ListRow
              icon="cloud-upload"
              iconTone="accent"
              title="Turn on encrypted backup"
              subtitle="So nothing is lost with your phone. Your entries are only on this phone until you do"
              onPress={() => router.push('/settings/sync')}
            />
            <ListRow icon="qr-code" title="Join my partner" subtitle="They already use Little Steps" onPress={() => router.push('/settings/join')} />
          </>
        )}
      </Card>

      {error ? <Text tone="danger">{error}</Text> : null}
      <Button
        label="Sign out"
        variant="ghost"
        icon="log-out"
        disabled={busy}
        onPress={async () => {
          if (
            await confirm({
              title: 'Sign out?',
              message: `Your data stays on this phone${status === 'on' ? ' and in the cloud copy, but this phone stops syncing' : ''}. After the first 5 days you need to sign in to use the app.`,
              confirmLabel: 'Sign out',
            })
          )
            void run(signOut);
        }}
      />
      <Button
        label="Delete my account"
        variant="danger"
        icon="person-remove"
        loading={busy}
        onPress={async () => {
          if (
            await confirm({
              title: 'Delete your account?',
              message:
                'This permanently deletes your email address from our server. Your data stays on this phone. The family’s cloud copy is deleted too, unless your partner still uses it. It cannot be undone.',
              confirmLabel: 'Delete account',
              destructive: true,
            })
          )
            void run(deleteAccount);
        }}
      />
      <Text variant="small" tone="muted">
        To erase what is on this phone as well, use Profile → Delete everything.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.lg },
  head: { gap: space.sm },
  points: { gap: space.md },
  list: { padding: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: 2 },
});
