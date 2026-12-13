import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ChipGroup, Screen, showToast, Text, TextField } from '@/components/ui';
import { NAME_MAX, type Answer, type BabyName } from '@/features/names/names';
import { answerName, editName, removeName, useNames } from '@/features/names/repo';
import { confirm } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';
import { space } from '@/theme/tokens';

const ANSWERS = [
  { value: 'love', label: 'Love it', emoji: '💗' },
  { value: 'maybe', label: 'Maybe', emoji: '☁️' },
  { value: 'no', label: 'Not for me', emoji: '🕊️' },
] as const;

/** One name on the list: the parent who suggested it can edit it, the other can change the answer. */
export default function NameDetails() {
  const { id, as } = useLocalSearchParams<{ id: string; as: string }>();
  const { data } = useNames();
  const row = data?.find((r) => r.id === id);
  if (!row) return <Screen noTopInset>{data ? <Text tone="muted">This name is no longer on the list.</Text> : null}</Screen>;
  return <Details key={row.id} row={row} viewer={as} />;
}

function Details({ row, viewer }: { row: BabyName; viewer: string }) {
  const mine = row.suggested_by === viewer;
  const [name, setName] = useState(row.name);
  const [reason, setReason] = useState(row.reason ?? '');

  const save = async () => {
    if ((await editName(row, name, reason)) === 'already') return showToast(`${name.trim()} is already on your list`, 'list');
    haptic.success();
    goBackOr('/care/names');
  };
  const remove = async () => {
    const ok = await confirm({
      title: `Take ${row.name} off the list?`,
      message: 'It goes away for both of you. You can always suggest it again.',
      confirmLabel: 'Take it off',
      destructive: true,
    });
    if (!ok) return;
    await removeName(row);
    goBackOr('/care/names');
  };

  return (
    <Screen noTopInset>
      {mine ? (
        <Card style={styles.card}>
          <TextField label="Name" value={name} onChangeText={setName} maxLength={NAME_MAX} autoCapitalize="words" autoCorrect={false} />
          <TextField label="Why I like it (optional)" value={reason} onChangeText={setReason} maxLength={120} />
          {row.answer ? (
            <Text variant="small" tone="muted">
              Your partner said “{ANSWERS.find((a) => a.value === row.answer)?.label}”. A different name starts as a new card.
            </Text>
          ) : null}
          <Button label="Save" icon="checkmark" disabled={!name.trim()} onPress={() => void save()} />
        </Card>
      ) : (
        <Card style={styles.card}>
          <Text variant="display" align="center">
            {row.name}
          </Text>
          {row.reason ? (
            <Text tone="muted" align="center">
              “{row.reason}”
            </Text>
          ) : null}
          <ChipGroup<Answer> label="Your answer" options={ANSWERS} value={row.answer} onChange={(v) => void answerName(row, v, viewer)} />
        </Card>
      )}
      <View>
        <Button label="Take it off the list" icon="trash" variant="ghost" size="md" onPress={() => void remove()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: space.md } });
