import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text, TextField } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Props = {
  /** Sending failed, or a minute has passed since the email was sent. */
  onStuck?: () => void;
  /** Signed in with the code. (The link opens /auth-callback instead.) */
  onSignedIn?: () => void;
};

/**
 * Email → sign-in link, or the number in the same email for when the link can't be opened on this phone. Tapping the link in the email (on this phone) opens the app at
 * /auth-callback, which finishes sign-in; this screen then updates by itself.
 */
export function EmailSignIn({ onStuck, onSignedIn }: Props) {
  const { c } = useTheme();
  const sendLink = useSync((s) => s.sendLink);
  const verifyCode = useSync((s) => s.verifyCode);
  const signInWithPassword = useSync((s) => s.signInWithPassword);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => {
      setWait((w) => w - 1);
      if (wait === 1) onStuck?.();
    }, 1000);
    return () => clearTimeout(t);
  }, [wait, onStuck]);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendLink(email);
      setSentTo(email.trim().toLowerCase());
      setWait(60);
      haptic.success();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      onStuck?.();
    } finally {
      setBusy(false);
    }
  };

  const signIn = async (how: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await how();
      haptic.success();
      onSignedIn?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // Only for accounts that were given a password, such as the one for store reviewers, who can't read our emails.
  if (password != null) {
    return (
      <View style={styles.wrap}>
        <TextField
          label="Your email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          autoCorrect={false}
          error={error ?? undefined}
          hint="Only for accounts that were given a password. Most people sign in with a link by email."
        />
        <Button
          label="Sign in"
          loading={busy}
          disabled={!EMAIL.test(email.trim()) || !password}
          onPress={() => void signIn(() => signInWithPassword(email, password))}
        />
        <Button
          label="Use a link by email instead"
          variant="ghost"
          size="md"
          onPress={() => {
            setPassword(null);
            setError(null);
          }}
        />
      </View>
    );
  }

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
          hint="We’ll email you a sign-in link. No password needed."
        />
        <Button label="Email me a sign-in link" icon="mail" loading={busy} disabled={!EMAIL.test(email.trim())} onPress={() => void send()} />
        {/* For app reviewers, who get a password for a test account. Kept small: parents sign in by email link. */}
        <Text
          variant="small"
          tone="muted"
          align="center"
          accessibilityRole="link"
          onPress={() => {
            setPassword('');
            setError(null);
          }}
          style={styles.reviewer}
        >
          Given a password to sign in? Use it here
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Card tone="accent" style={styles.row}>
        <Ionicons name="mail-open" size={26} color={c.accent} />
        <View style={styles.flex}>
          <Text variant="bodyStrong">Check your email on this phone</Text>
          <Text variant="small" tone="muted">
            We sent a link to {sentTo}. Open the email on this phone and tap the link. It brings you straight back here, signed in.
          </Text>
        </View>
      </Card>
      <Text variant="small" tone="muted">
        It can take a minute; check spam too. The link works once, for 1 hour, and only on this phone.
      </Text>
      <TextField
        label="Or type the code from the email"
        value={code}
        onChangeText={setCode}
        placeholder="123456"
        keyboardType="number-pad"
        autoComplete="one-time-code"
        maxLength={12}
        hint="For when you read your email on another device. If the email has no code, use the link."
      />
      {code ? <Button label="Sign in with the code" loading={busy} disabled={!/^\d{6,10}$/.test(code.replace(/\s/g, ''))} onPress={() => void signIn(() => verifyCode(sentTo, code))} /> : null}
      {error ? <Text tone="danger">{error}</Text> : null}
      <View style={styles.row}>
        <Button
          label={wait > 0 ? `Resend in ${wait}s` : 'Send again'}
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
            setWait(0);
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
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: 2 },
  reviewer: { paddingVertical: space.xs },
});
