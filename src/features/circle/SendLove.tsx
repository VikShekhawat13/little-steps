import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, showToast, Text, TextField } from '@/components/ui';
import { useQuery } from '@/db/useQuery';
import { haptic } from '@/lib/haptics';
import { formatDate } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { BLESSING_MAX, listBlessings, sendBlessing } from './blessings';
import { myProfile, type Follow } from './viewer';

/** On a relative's phone: a ❤️ in one tap, or a few kind words. Shows what they sent before. */
export function SendLove({ follow }: { follow: Follow }) {
  const { c } = useTheme();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'heart' | 'note' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sent = useQuery(['circle_item'], () => listBlessings(follow.householdId), [follow.householdId]).data ?? [];
  const mine = sent.filter((b) => b.mine).slice(0, 3);

  if (follow.removed || !follow.active) return null;
  if (!follow.blessings) {
    return (
      <Text variant="small" tone="muted" align="center">
        The parents turned off messages for now.
      </Text>
    );
  }

  const send = async (kind: 'heart' | 'note') => {
    setBusy(kind);
    setError(null);
    try {
      await sendBlessing(follow, myProfile(), kind === 'note' ? text : null);
      haptic.success();
      if (kind === 'note') setText('');
      showToast(kind === 'heart' ? 'Love sent' : 'Blessing sent', 'heart');
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card style={styles.gap}>
      <View style={styles.row}>
        <Ionicons name="heart" size={22} color={c.primary} />
        <Text variant="heading" style={styles.flex}>
          Send them love
        </Text>
      </View>
      <Button label="Send a ❤️" variant="secondary" size="md" loading={busy === 'heart'} disabled={busy != null} onPress={() => void send('heart')} />
      <TextField
        label="Or write a blessing"
        value={text}
        onChangeText={setText}
        maxLength={BLESSING_MAX}
        multiline
        placeholder="A few kind words"
        hint="Both parents see it, with who you are."
      />
      <Button label="Send blessing" icon="paper-plane" size="md" loading={busy === 'note'} disabled={busy != null || !text.trim()} onPress={() => void send('note')} />
      {error ? <Text tone="danger">{error}</Text> : null}
      {mine.length ? (
        <View style={styles.gapSm}>
          <Text variant="small" tone="muted">
            You sent
          </Text>
          {mine.map((b) => (
            <Text key={b.id} variant="small">
              {formatDate(b.at.slice(0, 10))} · {b.type === 'heart' ? '❤️' : b.body}
            </Text>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
  gapSm: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
});
