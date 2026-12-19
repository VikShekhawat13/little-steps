import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Card, ListRow, Screen, showToast, Text } from '@/components/ui';
import { ME_KINDS, type ShareKind } from '@/features/me/kinds';
import { setMeShared } from '@/features/me/repo';
import { useSettings } from '@/features/settings/store';
import { confirm } from '@/lib/confirm';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';

/** Each parent decides, kind by kind, what the other parent may see. Nothing is shared until they do. */
export default function MySharing() {
  const shared = useSettings((s) => s.meShare);
  const syncOn = useSync((s) => s.status === 'on');
  const [busy, setBusy] = useState(false);

  const change = async (kind: ShareKind, label: string, on: boolean) => {
    if (busy) return;
    const ok = await confirm(
      on
        ? {
            title: `Share your ${label.toLowerCase()}?`,
            message: `Your partner will see ${kind === 'mood' ? 'the moods you picked, but never your words' : 'what you noted so far and what you add'}. It also goes into your encrypted backup. Never to the family circle.`,
            confirmLabel: 'Share',
          }
        : {
            title: `Stop sharing your ${label.toLowerCase()}?`,
            message: 'It is taken off your partner’s phone and out of the backup the next time both phones sync. You keep it on this phone.',
            confirmLabel: 'Stop sharing',
          }
    );
    if (!ok) return;
    setBusy(true);
    try {
      await setMeShared(kind, on);
      showToast(on ? 'Shared with your partner' : 'Only you again', on ? 'people' : 'lock-closed');
      if (syncOn) void useSync.getState().syncNow();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen noTopInset>
      <Text>These entries are yours. Nobody else sees them unless you turn them on here, one by one.</Text>
      <Card style={styles.list}>
        {ME_KINDS.map((k) => (
          <ListRow
            key={k.value}
            icon={k.icon}
            title={k.label}
            subtitle={k.about}
            toggle={{ value: shared.includes(k.value), onChange: (v) => void change(k.value, k.label, v) }}
          />
        ))}
      </Card>
      <Card tone="secondary" style={styles.note}>
        <Text variant="bodyStrong">What you keep to yourself stays on this phone</Text>
        <Text variant="small">
          It is never uploaded, so it is not in the backup. If this phone is lost or the app is removed, it is gone, unless you exported a copy from Profile → Export my data.
        </Text>
      </Card>
      {syncOn ? null : (
        <Card style={styles.list}>
          <ListRow icon="cloud-outline" iconTone="accent" title="Sharing needs the backup" subtitle="Turn it on, and what you share reaches your partner" onPress={() => router.push('/settings/sync')} />
        </Card>
      )}
      <Text variant="small" tone="muted" align="center">
        The family circle never sees any of this.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({ list: { padding: space.xs }, note: { gap: space.xs } });
