import { Ionicons } from '@expo/vector-icons';
import { Alert, StyleSheet, View } from 'react-native';

import { Button, Card, Screen, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { emailUs, openPage } from '@/features/app/contact';
import { noticeFull, NOTICE_VERSION, PRIVACY_PAGE } from '@/features/privacy/notice';
import { getCurrentConsent, type ConsentRecord } from '@/features/privacy/repo';
import { useQuery } from '@/db/useQuery';
import { authenticate } from '@/features/lock/lock';
import { useSettings } from '@/features/settings/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function PrivacySettings() {
  const { c } = useTheme();
  const encrypted = useBoot((s) => s.encrypted);
  const wipe = useBoot((s) => s.wipe);
  const appLock = useSettings((s) => s.appLock);
  const { data: consent } = useQuery<ConsentRecord | null>(['consent_record'], getCurrentConsent);

  const withdraw = () => {
    Alert.alert(
      'Withdraw consent?',
      'Little Steps can’t work without storing what you enter, so withdrawing consent erases all your data from this phone (and the cloud copy, if sync is on). It cannot be undone. Export first if you want a copy.',
      [
        { text: 'Keep my data', style: 'cancel' },
        {
          text: 'Withdraw and delete',
          style: 'destructive',
          onPress: async () => {
            if (appLock && !(await authenticate('Confirm'))) return;
            try {
              await wipe();
            } catch (e) {
              Alert.alert('Couldn’t delete the cloud copy', `${e instanceof Error ? e.message : String(e)}\n\nNothing was deleted. Connect to the internet and try again.`);
            }
          },
        },
      ]
    );
  };

  return (
    <Screen noTopInset>
      <Card tone="accent" style={styles.status}>
        <Ionicons name={encrypted ? 'shield-checkmark' : 'warning'} size={28} color={encrypted ? c.accent : c.warning} />
        <View style={styles.flex}>
          <Text variant="bodyStrong">{encrypted ? 'Encrypted on this phone' : 'Not encrypted (development build)'}</Text>
          <Text variant="small" tone="muted">
            {consent
              ? `You agreed on ${new Date(consent.granted_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · notice version ${NOTICE_VERSION}`
              : 'No consent on record'}
          </Text>
        </View>
      </Card>

      {noticeFull.map((s) => (
        <View key={s.heading} style={styles.section}>
          <Text variant="heading">{s.heading}</Text>
          <Text tone="muted">{s.body}</Text>
        </View>
      ))}

      <Button label="Write to us" variant="secondary" icon="mail" onPress={emailUs} />
      <Button label="Open this notice as a web page" variant="ghost" icon="open-outline" onPress={() => openPage(PRIVACY_PAGE)} />
      <Button label="Withdraw consent" variant="danger" icon="close-circle" onPress={withdraw} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: 2 },
  section: { gap: space.xs },
});
