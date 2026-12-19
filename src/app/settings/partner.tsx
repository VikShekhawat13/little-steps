import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { Button, Card, ListRow, Screen, showToast, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { authenticate } from '@/features/lock/lock';
import { useDataActions } from '@/features/privacy/useDataActions';
import { useSettings } from '@/features/settings/store';
import { confirm } from '@/lib/confirm';
import { dayOf, relativeDay } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useSync, type FamilyParent } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** The two parents: invite, remove, or leave. Both have the same say. */
export default function Partner() {
  const { c } = useTheme();
  const status = useSync((s) => s.status);
  const listParents = useSync((s) => s.listParents);
  const removePartner = useSync((s) => s.removePartner);
  const leaveFamily = useSync((s) => s.leaveFamily);
  const refreshGate = useBoot((s) => s.refreshGate);
  const { exporting, onExport } = useDataActions();
  const [parents, setParents] = useState<FamilyParent[] | null>(null);
  const [busy, setBusy] = useState<'remove' | 'leave' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (status !== 'on') return;
    setError(null);
    try {
      setParents(await listParents());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [status, listParents]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  if (status !== 'on') {
    return (
      <Screen noTopInset>
        <Text tone="muted">Share the same family on both phones. It works through your encrypted backup, so turn that on first.</Text>
        <Button label="Turn on sync" icon="cloud-upload" onPress={() => router.push('/settings/sync')} />
        <Button label="Join my partner’s family" icon="qr-code" variant="secondary" onPress={() => router.push('/settings/join')} />
      </Screen>
    );
  }

  const partner = parents?.find((p) => !p.me);

  const run = async (what: 'remove' | 'leave', fn: () => Promise<void>) => {
    if (useSettings.getState().appLock && !(await authenticate(what === 'leave' ? 'Leave this family' : 'Remove partner'))) return;
    setBusy(what);
    setError(null);
    try {
      await fn();
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Remove your partner?',
      message:
        'Their phone stops getting anything new at once, and can’t change the family any more. What is already on their phone stays there. You can invite them again any time.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok || !partner) return;
    await run('remove', async () => {
      await removePartner(partner.userId);
      showToast('Your partner was removed', 'checkmark-circle');
      await reload();
    });
  };

  const leave = async () => {
    const ok = await confirm({
      title: 'Leave this family?',
      message:
        'The family, the backup and the family circle stay as they are for the other parent. The family is cleared from this phone; your mood journal and letters only you can read stay. To come back, scan a new code from the other parent.',
      confirmLabel: 'Leave',
      destructive: true,
    });
    if (!ok) return;
    await run('leave', async () => {
      await leaveFamily();
      await refreshGate();
    });
  };

  return (
    <Screen noTopInset>
      {parents ? (
        <Card style={styles.list}>
          {parents.map((p) => (
            <ListRow
              key={p.userId}
              icon="person"
              iconTone={p.me ? 'primary' : 'secondary'}
              title={p.me ? 'You' : 'Your partner'}
              subtitle={`In this family since ${relativeDay(dayOf(p.joinedAt)).toLowerCase()}`}
            />
          ))}
        </Card>
      ) : error ? null : (
        <ActivityIndicator color={c.primary} />
      )}

      {parents && !partner ? (
        <>
          <Text tone="muted">You’re the only parent here. Show a one-time code for your partner to scan.</Text>
          <Button label="Invite partner" icon="qr-code" onPress={() => router.push('/settings/invite')} />
        </>
      ) : null}
      {partner ? (
        <>
          <Button label="Remove partner" icon="person-remove" variant="danger" loading={busy === 'remove'} onPress={() => void remove()} />
          <Text variant="heading">Leave this family</Text>
          <Text tone="muted">Only you go. Everything else keeps working, and you can join again with a new code.</Text>
          <Button label="Export a copy first" icon="download" variant="ghost" loading={exporting} onPress={onExport} />
          <Button label="Leave this family" icon="exit" variant="danger" loading={busy === 'leave'} onPress={() => void leave()} />
        </>
      ) : null}
      {error ? (
        <>
          <Text tone="danger">{error}</Text>
          {parents ? null : <Button label="Try again" icon="refresh" variant="secondary" onPress={() => void reload()} />}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ list: { padding: space.xs } });
