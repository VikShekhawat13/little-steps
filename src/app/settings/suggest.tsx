import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Checkbox } from '@/components/Checkbox';
import { Button, Card, Screen, Segmented, showToast, Text, TextField } from '@/components/ui';
import { canSend, KINDS, MAX_BODY, type SuggestionKind } from '@/features/suggestions/rules';
import { flushSuggestions, sendSuggestion, useSuggestions } from '@/features/suggestions/repo';
import { dayOf, formatDate } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Ideas, problems and kind words, sent to the owner's private list. Works offline: it waits and goes later. */
export default function SuggestScreen() {
  const { c } = useTheme();
  const signedIn = useSync((s) => s.status === 'on' || s.status === 'signed_in');
  const past = useSuggestions().data ?? [];
  const [kind, setKind] = useState<SuggestionKind>('idea');
  const [body, setBody] = useState('');
  const [mayContact, setMayContact] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const k = KINDS.find((x) => x.value === kind)!;

  // Anything that waited for internet goes now.
  useEffect(() => void flushSuggestions(), []);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const sent = await sendSuggestion(kind, body, signedIn && mayContact);
      haptic.success();
      setBody('');
      setMayContact(false);
      showToast(sent ? 'Thank you! We read every one.' : 'Saved. It goes as soon as you’re online.', 'heart');
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen noTopInset footer={<Button label="Send" icon="send" loading={busy} disabled={!canSend(body)} onPress={() => void send()} />}>
      <View style={styles.head}>
        <Text variant="title">Help shape Little Steps</Text>
        <Text tone="muted">Tell us what to add, what isn’t working, or what you love. We read every message, and it decides what we build next.</Text>
      </View>
      <Segmented accessibilityLabel="What kind of message" value={kind} onChange={setKind} options={KINDS.map((x) => ({ value: x.value, label: x.label }))} />
      <TextField label="Your message" placeholder={k.placeholder} value={body} onChangeText={setBody} multiline maxLength={MAX_BODY} />
      <Card tone="secondary" style={styles.row}>
        <Ionicons name="shield-checkmark" size={20} color={c.secondary} />
        <Text variant="small" style={styles.flex}>
          Please don’t include health details or names. This message is read by us, unlike your family’s data, which we can’t read.
        </Text>
      </Card>
      {signedIn ? <Checkbox checked={mayContact} onChange={setMayContact} label="You may email me about this" /> : null}
      {error ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      {past.length ? (
        <View style={styles.past}>
          <Text variant="heading">What you sent</Text>
          {past.map((s) => (
            <Card key={s.id} style={styles.item}>
              <Text variant="small" tone="muted">
                {`${KINDS.find((x) => x.value === s.kind)?.label ?? ''} · ${formatDate(dayOf(s.at))} · ${s.sent_at ? 'Sent' : 'Waiting to send'}`}
              </Text>
              <Text numberOfLines={4}>{s.body}</Text>
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  past: { gap: space.sm, marginTop: space.lg },
  item: { gap: space.xs },
});
