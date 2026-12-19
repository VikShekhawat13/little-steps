import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { useDataActions } from '@/features/privacy/useDataActions';
import { useSettings } from '@/features/settings/store';
import { confirm } from '@/lib/confirm';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';

const WORDS = {
  deleted: {
    title: 'Your shared family was deleted',
    body: 'The other parent deleted the family’s shared copy and the family circle. Nothing was deleted from this phone. What would you like to do with the copy here?',
  },
  removed: {
    title: 'You’re no longer in the shared family',
    body: 'The other parent removed this account. This phone gets nothing new, but nothing was deleted from it. To come back, ask them for a new code.',
  },
  gone: {
    title: 'This phone isn’t connected to the family',
    body: 'The shared family ended, or this account left it on another phone. Nothing was deleted from this phone.',
  },
} as const;

/** Takes the place of the tabs once, when the shared family ended from another phone. Only this parent decides about this phone. */
export function FamilyEnded({ reason }: { reason: keyof typeof WORDS }) {
  const set = useSettings((s) => s.set);
  const clearFamilyHere = useSync((s) => s.clearFamilyHere);
  const refreshGate = useBoot((s) => s.refreshGate);
  const { exporting, onExport } = useDataActions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const keep = () => set('familyEnded', null);
  const remove = async () => {
    const ok = await confirm({
      title: 'Delete the family from this phone?',
      message: 'Everything the family saved is deleted from this phone. Your mood journal and letters only you can read stay. This can’t be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await clearFamilyHere();
      await refreshGate();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text variant="title">{WORDS[reason].title}</Text>
      <Text>{WORDS[reason].body}</Text>
      <Card style={styles.gap}>
        <Button label="Keep it on this phone" icon="phone-portrait" onPress={() => void keep()} />
        {reason === 'deleted' ? (
          <Button label="Keep it and back it up again" icon="cloud-upload" variant="secondary" onPress={() => void keep().then(() => router.push('/settings/sync'))} />
        ) : (
          <Button label="Join again with a code" icon="qr-code" variant="secondary" onPress={() => void keep().then(() => router.push('/settings/join'))} />
        )}
        <Button label="Export a copy" icon="download" variant="ghost" loading={exporting} onPress={onExport} />
      </Card>
      <Button label="Delete it from this phone" icon="trash" variant="danger" loading={busy} onPress={() => void remove()} />
      {error ? <Text tone="danger">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: space.lg }, gap: { gap: space.md } });
