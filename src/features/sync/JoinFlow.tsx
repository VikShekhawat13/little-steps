import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Checkbox } from '@/components/Checkbox';
import { Button, Card, Segmented, Text, TextField } from '@/components/ui';
import { track } from '@/features/analytics/usage';
import { useDataActions } from '@/features/privacy/useDataActions';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { useNoTrialOnSignUp } from '@/features/plan/TrialOffer';
import { EmailSignIn } from './EmailSignIn';
import { QrScanner } from './QrScanner';
import { SyncNotice } from './SyncNotice';

/**
 * Joins an existing family on this phone: sign in with email, then scan the partner's
 * invite QR (or, for your own new phone, type the recovery code).
 */
export function JoinFlow({
  onJoined,
  replacesData,
  initialMode = 'qr',
}: {
  onJoined: () => void;
  replacesData: boolean;
  /** Recovery code first, for your own new phone. */
  initialMode?: 'qr' | 'code';
}) {
  // Joining or following a family: this account doesn't start a trial of its own.
  useNoTrialOnSignUp();
  const { c } = useTheme();
  const status = useSync((s) => s.status);
  const joinWithInvite = useSync((s) => s.joinWithInvite);
  const restoreWithCode = useSync((s) => s.restoreWithCode);
  const [mode, setMode] = useState<'qr' | 'code'>(initialMode);
  const [agreed, setAgreed] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // On a phone that already has a family: what to do once the parent said yes to replacing it.
  const [confirm, setConfirm] = useState<(() => Promise<void>) | null>(null);
  const { exporting, onExport } = useDataActions();

  if (status === 'unconfigured') {
    return <Text tone="muted">Sync isn’t set up in this build of the app.</Text>;
  }

  // Replacing this phone's family deletes what was entered here, so it waits for a clear yes, with export offered.
  const start = (fn: () => Promise<void>) => {
    if (replacesData) setConfirm(() => fn);
    else void run(fn);
  };

  const run = async (fn: () => Promise<void>) => {
    setConfirm(null);
    setBusy(true);
    setError(null);
    try {
      await fn();
      haptic.success();
      onJoined();
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <SyncNotice short={status !== 'signed_out'} />
      {replacesData ? (
        <Card tone="secondary" style={styles.row}>
          <Ionicons name="information-circle" size={22} color={c.secondary} />
          <Text variant="small" style={styles.flex}>
            Joining replaces the family details on this phone with your partner’s. Anything you entered here only will be removed.
          </Text>
        </Card>
      ) : null}

      <Text variant="heading">1. Sign in</Text>
      {status === 'signed_out' ? (
        <EmailSignIn />
      ) : (
        <Card tone="accent" style={styles.row}>
          <Ionicons name="checkmark-circle" size={22} color={c.accent} />
          <Text style={styles.flex}>Signed in</Text>
        </Card>
      )}

      {status !== 'signed_out' ? (
        <Checkbox checked={agreed} onChange={setAgreed} label="I agree to my family’s data syncing through an encrypted cloud copy, as described above." />
      ) : null}

      {status !== 'signed_out' && agreed ? (
        <>
          <Text variant="heading">2. Connect to your family</Text>
          <Segmented
            accessibilityLabel="How to connect"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError(null);
            }}
            options={[
              { value: 'qr', label: 'Scan partner’s QR' },
              { value: 'code', label: 'Recovery code' },
            ]}
          />
          {mode === 'qr' ? (
            <>
              <Text variant="small" tone="muted">
                On your partner’s phone: tap the picture at the top left → Partner → Invite partner. Then scan the code it shows.
              </Text>
              <QrScanner label="Scan partner’s code" hint="Point at the code on your partner’s phone" paused={busy || confirm != null} onScanned={(data) => start(() => joinWithInvite(data).then(() => track('partner_joined')))} />
            </>
          ) : (
            <>
              <Text variant="small" tone="muted">
                For your own new phone: type the recovery code you wrote down when sync was turned on.
              </Text>
              <TextField
                label="Recovery code"
                value={code}
                onChangeText={setCode}
                placeholder="ABCD-EFGH-…"
                autoCapitalize="characters"
                autoCorrect={false}
              />
              <Button label="Restore" icon="key" loading={busy} disabled={code.replace(/[\s-]/g, '').length < 54} onPress={() => start(() => restoreWithCode(code))} />
            </>
          )}
          {confirm ? (
            <Card tone="secondary" style={styles.confirm} accessibilityLiveRegion="polite">
              <Text variant="heading">Replace what’s on this phone?</Text>
              <Text variant="small">
                Joining shows your partner’s family here. Everything entered on this phone so far is deleted, except your mood
                journal and letters only you can read. This can’t be undone.
              </Text>
              <Button label="Export a copy first" icon="download" variant="ghost" loading={exporting} onPress={() => void onExport()} />
              <Button label="Join and replace" icon="people" onPress={() => void run(confirm)} />
              <Button label="Cancel" variant="ghost" onPress={() => setConfirm(null)} />
            </Card>
          ) : null}
          {busy ? (
            <View style={styles.row}>
              <ActivityIndicator color={c.primary} />
              <Text tone="muted">Connecting and downloading your family’s data…</Text>
            </View>
          ) : null}
          {error ? (
            <Text tone="danger" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  confirm: { gap: space.sm },
});
