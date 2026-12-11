import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Text, TextField } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Two steps: email → 6-digit code from the email. Calls onDone once signed in. */
export function EmailSignIn({ onDone }: { onDone?: () => void }) {
  const sendCode = useSync((s) => s.sendCode);
  const verifyCode = useSync((s) => s.verifyCode);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendCode(email);
      setSentTo(email.trim().toLowerCase());
      setWait(60);
      haptic.success();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!sentTo) return;
    setBusy(true);
    setError(null);
    try {
      await verifyCode(sentTo, code);
      haptic.success();
      onDone?.();
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!sentTo) {
    return (
      <View style={styles.wrap}>
        <TextField
          label="Your email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          error={error ?? undefined}
          hint="We’ll email you a 6-digit code. No password needed."
        />
        <Button label="Send code" icon="mail" loading={busy} disabled={!EMAIL.test(email.trim())} onPress={() => void send()} />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Text tone="muted">
        We sent a 6-digit code to <Text variant="bodyStrong">{sentTo}</Text>. It can take a minute; check spam too.
      </Text>
      <TextField
        label="Code from the email"
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
        placeholder="123456"
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        error={error ?? undefined}
      />
      <Button label="Sign in" icon="log-in" loading={busy} disabled={code.length !== 6} onPress={() => void verify()} />
      <View style={styles.row}>
        <Button
          label={wait > 0 ? `Resend in ${wait}s` : 'Resend code'}
          variant="ghost"
          size="md"
          disabled={wait > 0 || busy}
          onPress={() => void send()}
          style={styles.flex}
        />
        <Button
          label="Change email"
          variant="ghost"
          size="md"
          onPress={() => {
            setSentTo(null);
            setCode('');
            setError(null);
          }}
          style={styles.flex}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
