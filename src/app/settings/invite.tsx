import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button, Card, Screen, Text } from '@/components/ui';
import { formatTime } from '@/lib/dates';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Shows a one-time invite QR. It carries the family key, so it's only shown on request and never saved. */
export default function InvitePartner() {
  const { c } = useTheme();
  const createInvite = useSync((s) => s.createInvite);
  const syncOn = useSync((s) => s.status === 'on');
  const [invite, setInvite] = useState<{ text: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!syncOn) return;
    let live = true;
    createInvite()
      .then((i) => live && setInvite(i))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [createInvite, attempt, syncOn]);

  // The code carries the family key, which exists only once sync is on.
  if (!syncOn) {
    return (
      <Screen noTopInset>
        <Text variant="title">Invite your partner</Text>
        <Text tone="muted">First turn on Backup & partner sync on this phone. Then come back here to show your partner the code.</Text>
        <Button label="Turn on sync" icon="cloud-upload" onPress={() => router.replace('/settings/sync')} />
      </Screen>
    );
  }

  return (
    <Screen noTopInset>
      <Text variant="title">Invite your partner</Text>
      <Text tone="muted">
        On your partner’s phone: install Little Steps, choose “Join my partner”, sign in and scan this code. Already using the app on their own? More → Backup & partner sync → join.
      </Text>
      <Card style={styles.qrCard}>
        {invite ? (
          <View style={styles.qrBg}>
            <QRCode value={invite.text} size={240} ecl="M" color="#1B1B1F" backgroundColor="#FFFFFF" />
          </View>
        ) : error ? (
          <Text tone="danger">{error}</Text>
        ) : (
          <ActivityIndicator color={c.primary} />
        )}
      </Card>
      {invite ? (
        <Text variant="small" tone="muted" align="center">
          Works once, until {formatTime(invite.expiresAt)} tomorrow.
        </Text>
      ) : null}
      <Text variant="small" tone="muted">
        🔒 This code contains your family’s encryption key. Show it only to your partner, in person. Don’t screenshot or send it.
      </Text>
      <Button label="Make a new code" icon="refresh" variant="secondary" onPress={() => {
          setInvite(null);
          setError(null);
          setAttempt((a) => a + 1);
        }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  qrCard: { alignItems: 'center', justifyContent: 'center', minHeight: 300 },
  qrBg: { padding: space.md, backgroundColor: '#FFFFFF', borderRadius: 12 },
});
