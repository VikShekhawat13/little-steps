import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button, Card, Screen, Text } from '@/components/ui';
import { createCircleQr } from '@/features/circle/repo';
import { formatTime } from '@/lib/dates';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** A one-time QR for a relative who is here in person. It carries the circle key, never the family key. */
export default function CircleQr() {
  const { c } = useTheme();
  const householdId = useSync((s) => s.householdId);
  const [invite, setInvite] = useState<{ text: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!householdId) return;
    let live = true;
    createCircleQr(householdId)
      .then((i) => live && setInvite(i))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [householdId, attempt]);

  return (
    <Screen noTopInset>
      <Text variant="title">Invite to your family circle</Text>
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
      <Text tone="muted">
        On their phone: install Little Steps, choose “I’m family”, sign in and scan this code. They’re in at once.
      </Text>
      <Text variant="small" tone="muted">
        🔒 This code opens what you share with your family circle, and nothing else. Show it only to the person joining. Far away? Send an invite link instead.
      </Text>
      <Button
        label="Make a new code"
        icon="refresh"
        variant="secondary"
        onPress={() => {
          setInvite(null);
          setError(null);
          setAttempt((a) => a + 1);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  qrCard: { alignItems: 'center', justifyContent: 'center', minHeight: 300 },
  qrBg: { padding: space.md, backgroundColor: '#FFFFFF', borderRadius: 12 },
});
