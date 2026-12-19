import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HelpTip } from '@/components/coachmarks/Coachmarks';
import { Button, Card, EmptyState, Screen, Segmented, showToast, Text, TextField } from '@/components/ui';
import { stageOf, useHousehold } from '@/features/household/repo';
import { deleteLetter, LETTER_MAX, saveLetter, useLetters, type Letter } from '@/features/letters/repo';
import { usePeople } from '@/features/people/repo';
import { roleLabel } from '@/features/people/roles';
import { confirm } from '@/lib/confirm';
import { dayOf, formatDate } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';

export default function Letters() {
  const { data } = useLetters();
  const { me, people } = usePeople();
  const expecting = stageOf(useHousehold().data) !== 'parent';
  const [editing, setEditing] = useState<Letter | null>(null);
  /** A fresh, empty form after each save. */
  const [round, setRound] = useState(0);

  const isMine = (l: Letter) => !l.shared || l.author === me;
  const from = (l: Letter) => {
    if (isMine(l)) return 'you';
    const person = people.find((p) => p.id === l.author);
    return person ? roleLabel(person.role, expecting) : 'your partner';
  };

  return (
    <Screen noTopInset>
      <View style={styles.head}>
        <Text tone="muted" style={styles.flex}>
          A few words for your little one, to read together one day.
        </Text>
        <HelpTip
          id="letters.private"
          title="Yours, until you share it"
          body="A letter you keep to yourself stays on this phone. It is never uploaded, so it is not in the backup either. Use Profile → Export my data to keep a copy. A shared letter is on both phones when sync is on."
        />
      </View>
      <Write
        key={`${editing?.id ?? 'new'}-${round}`}
        existing={editing}
        onDone={() => {
          setEditing(null);
          setRound((n) => n + 1);
        }}
      />
      {data?.length ? (
        data.map((l) => (
          <Card
            key={l.id}
            style={styles.card}
            onPress={isMine(l) ? () => setEditing(l) : undefined}
            accessibilityLabel={isMine(l) ? `Your letter of ${formatDate(dayOf(l.at))}. ${l.body}. Tap to edit` : undefined}
          >
            <Text variant="small" tone="muted">
              {formatDate(dayOf(l.at))} · from {from(l)} · {l.shared ? 'for both of you' : '🔒 only you'}
            </Text>
            <Text>{l.body}</Text>
          </Card>
        ))
      ) : (
        <EmptyState icon="mail-outline" title="No letters yet" body="One sentence is a letter too." />
      )}
    </Screen>
  );
}

function Write({ existing, onDone }: { existing: Letter | null; onDone: () => void }) {
  const [body, setBody] = useState(existing?.body ?? '');
  const [shared, setShared] = useState(!!existing?.shared);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await saveLetter(existing, body, shared);
      haptic.success();
      showToast(shared ? 'Saved for the two of you' : 'Saved, just for you', shared ? 'heart' : 'lock-closed');
      onDone();
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({
      title: 'Delete this letter?',
      message: existing.shared ? 'It is removed for both of you.' : 'It is removed from this phone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteLetter(existing);
    onDone();
  };

  return (
    <Card style={styles.form}>
      <TextField
        label={existing ? 'Change this letter' : 'Dear little one…'}
        value={body}
        onChangeText={setBody}
        maxLength={LETTER_MAX}
        multiline
        placeholder="Today I thought about you when…"
      />
      <View style={styles.who}>
        <Text variant="small" tone="muted">
          Who can read it?
        </Text>
        <Segmented<'me' | 'both'>
          accessibilityLabel="Who can read it?"
          value={shared ? 'both' : 'me'}
          onChange={(v) => setShared(v === 'both')}
          options={[
            { value: 'me', label: 'Only me' },
            { value: 'both', label: 'Both of us' },
          ]}
        />
      </View>
      <Button label="Save letter" icon="checkmark" disabled={!body.trim()} loading={busy} onPress={() => void save()} />
      {existing ? (
        <View style={styles.row}>
          <Button label="Cancel" variant="ghost" size="md" style={styles.flex} onPress={onDone} />
          <Button label="Delete" variant="danger" size="md" style={styles.flex} onPress={() => void remove()} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  card: { gap: space.sm },
  form: { gap: space.md },
  who: { gap: space.xs },
  row: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
