import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ChipGroup, Screen, Segmented, Text, TextField } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { RELATIONS, type Relation } from './people';
import { askToJoin, checkRequest, joinWithCircleQr, pendingCheckNumber } from './viewer';
import { useSettings } from '@/features/settings/store';
import { EmailSignIn } from '@/features/sync/EmailSignIn';
import { QrScanner } from '@/features/sync/QrScanner';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { useNoTrialOnSignUp } from '@/features/plan/TrialOffer';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * A relative joins a family's circle: sign in, say who they are, then scan the QR or use the link.
 * With a link, they wait here until a parent lets them in. Used on first start, and from the family screen
 * to follow one more family. An invite link that opened the app is filled in already.
 */
export function JoinCircle({ more = false, onBack }: { more?: boolean; onBack: () => void }) {
  // Joining or following a family: this account doesn't start a trial of its own.
  useNoTrialOnSignUp();
  const { c } = useTheme();
  const status = useSync((s) => s.status);
  const relation = useSettings((s) => s.circleRelation) as Relation | null;
  const savedName = useSettings((s) => s.myName);
  const pending = useSettings((s) => s.circlePending);
  const refreshGate = useBoot((s) => s.refreshGate);
  const opened = useSettings((s) => s.circleInviteLink);

  const [pick, setPick] = useState<Relation | null>(relation);
  const [name, setName] = useState(savedName ?? '');
  const [editing, setEditing] = useState(relation == null);
  const [mode, setMode] = useState<'qr' | 'link'>(opened ? 'link' : 'qr');
  const [link, setLink] = useState(opened ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [check, setCheck] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);

  const joined = useCallback(async () => {
    haptic.success();
    await refreshGate();
    router.replace('/family');
  }, [refreshGate]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      haptic.warning();
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  // Waiting for a parent: show the check number, and look again now and then while this screen is open.
  const look = useCallback(async () => {
    const state = await checkRequest();
    if (state === 'approved') return joined();
    if (state === 'declined') setAnswer('They didn’t let this request in. If that was a mistake, ask them for a new link.');
    if (state === 'gone') setAnswer('The request ran out after a week. Ask them for a new link.');
  }, [joined]);

  useEffect(() => {
    if (!pending) return;
    void pendingCheckNumber().then(setCheck);
    const t = setInterval(() => void look().catch(() => undefined), 20_000);
    return () => clearInterval(t);
  }, [pending, look]);

  const saveAbout = () =>
    run(async () => {
      await useSettings.getState().set('circleRelation', pick);
      await useSettings.getState().set('myName', name.trim() || null);
      setEditing(false);
    });

  return (
    <Screen noTopInset={more}>
      <View style={styles.head}>
        <Text variant="title">{more ? 'Follow one more family' : 'Join your family’s circle'}</Text>
        <Text tone="muted">
          Follow along with the parents on your own phone: the weeks, and the moments they choose to share. You can send them love, but you can’t change anything.
        </Text>
      </View>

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
        <>
          <Text variant="heading">2. Who are you to them?</Text>
          {editing ? (
            <Card style={styles.gap}>
              <ChipGroup<Relation> options={RELATIONS.map((r) => ({ value: r.id, label: r.label }))} value={pick} onChange={setPick} compact />
              <TextField
                label="Your name (optional)"
                value={name}
                onChangeText={setName}
                maxLength={40}
                autoCapitalize="words"
                placeholder="Your first name"
                hint="The parents see it next to who you are."
              />
              <Button label="Continue" icon="arrow-forward" disabled={!pick} loading={busy} onPress={() => void saveAbout()} />
            </Card>
          ) : (
            <Card style={styles.row} onPress={() => setEditing(true)} accessibilityLabel="Change who you are">
              <Ionicons name="person-circle" size={22} color={c.primary} />
              <Text style={styles.flex}>
                {RELATIONS.find((r) => r.id === relation)?.label}
                {savedName ? ` · ${savedName}` : ''}
              </Text>
              <Text variant="small" tone="primary">
                Change
              </Text>
            </Card>
          )}
        </>
      ) : null}

      {status !== 'signed_out' && !editing ? (
        pending ? (
          <Card tone="secondary" style={styles.gap} accessibilityLiveRegion="polite">
            <Text variant="heading">Waiting for them to let you in</Text>
            <Text>
              Your check number is <Text variant="bodyStrong">{check ?? '····'}</Text>. They see a number on their phone too. If you’re on a call, read yours to them.
            </Text>
            <Text variant="small" tone="muted">
              This page looks again by itself every little while.
            </Text>
            <Button label="Look again now" icon="refresh" variant="secondary" loading={busy} onPress={() => void run(look)} />
          </Card>
        ) : (
          <>
            <Text variant="heading">3. Connect to the family</Text>
            {answer ? <Text tone="muted">{answer}</Text> : null}
            <Segmented
              accessibilityLabel="How to connect"
              value={mode}
              onChange={(m) => {
                setMode(m);
                setError(null);
              }}
              options={[
                { value: 'qr', label: 'Scan their code' },
                { value: 'link', label: 'I got a link' },
              ]}
            />
            {mode === 'qr' ? (
              <>
                <Text variant="small" tone="muted">
                  With them? On their phone: tap the picture at the top left → Family circle → Show a QR code. Then scan it.
                </Text>
                <QrScanner label="Scan their code" hint="Point at the code on their phone" paused={busy} onScanned={(data) => void run(async () => {
                    await joinWithCircleQr(data);
                    await useSettings.getState().set('circleInviteLink', null);
                    await joined();
                  })} />
              </>
            ) : (
              <>
                <Text variant="small" tone="muted">
                  Far away? Paste the link they sent you. Then they let you in from their phone.
                </Text>
                <TextField label="Invite link" value={link} onChangeText={setLink} placeholder="https://…" autoCapitalize="none" autoCorrect={false} />
                <Button
                  label="Ask to join"
                  icon="paper-plane"
                  loading={busy}
                  disabled={link.trim().length < 20}
                  onPress={() =>
                    void run(async () => {
                      setAnswer(null);
                      setCheck(await askToJoin(link));
                      await useSettings.getState().set('circleInviteLink', null);
                    })
                  }
                />
              </>
            )}
          </>
        )
      ) : null}

      {error ? <Text tone="danger">{error}</Text> : null}
      <Text variant="small" tone="primary" align="center" onPress={onBack} accessibilityRole="link" style={styles.link}>
        Go back
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.sm },
  gap: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  link: { paddingVertical: space.md },
});
