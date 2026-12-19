import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, ListRow, Screen, showToast, Text } from '@/components/ui';
import { useChecklists } from '@/features/checklists/repo';
import { stageOf, useHousehold } from '@/features/household/repo';
import { CONTACT_KINDS, dialable, useContacts, type Contact } from '@/features/ready/repo';
import { openHospitalBag } from '@/features/today/expecting';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Everything for the moment it starts, with big buttons and little to read. */
export default function Ready() {
  const { c } = useTheme();
  const contacts = useContacts().data;
  const born = stageOf(useHousehold().data) === 'parent';
  const bag = useChecklists().data?.find((l) => l.kind === 'hospital_bag');
  if (!contacts) return <Screen noTopInset>{null}</Screen>;
  const hospital = contacts.find((x) => x.kind === 'hospital');

  const call = (x: Contact) => {
    haptic.press();
    // Opens the dialler with the number filled in; the person decides to press call.
    Linking.openURL(`tel:${dialable(x.phone) ?? ''}`).catch(() => showToast(`Dial ${x.phone}`, 'call'));
  };
  const edit = (params: { id?: string; kind?: string }) => router.push({ pathname: '/care/contact', params });

  return (
    <Screen noTopInset>
      <Stack.Screen options={{ title: born ? 'Who to call' : 'Ready for the day' }} />
      {born ? null : <Button label="Time contractions" icon="timer" onPress={() => router.push('/care/contractions')} style={styles.big} />}
      {hospital ? (
        <Button label={`Call ${hospital.label}`} icon="call" variant="secondary" onPress={() => call(hospital)} style={styles.big} />
      ) : (
        <Button label="Add the hospital’s number" icon="add" variant="secondary" onPress={() => edit({ kind: 'hospital' })} style={styles.big} />
      )}
      {born ? null : <Button
        label={bag ? `The bag · ${bag.done} of ${bag.total} packed` : 'The bag'}
        icon="bag-handle"
        variant="ghost"
        onPress={() => void openHospitalBag()}
        style={styles.big}
      />}

      <Text variant="heading">Who to call</Text>
      {contacts.length ? (
        <Card style={styles.list}>
          {contacts.map((x) => (
            <View key={x.id} style={styles.row}>
              <Text variant="title">{CONTACT_KINDS.find((k) => k.value === x.kind)?.emoji ?? '📞'}</Text>
              <Pressable style={styles.flex} accessibilityRole="button" accessibilityLabel={`Edit ${x.label}`} onPress={() => edit({ id: x.id })}>
                <Text variant="bodyStrong">{x.label}</Text>
                <Text variant="small" tone="muted">
                  {x.phone} · Edit
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Call ${x.label}, ${x.phone}`}
                onPress={() => call(x)}
                style={({ pressed }) => [styles.call, { backgroundColor: c.accentSoft }, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="call" size={22} color={c.accent} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : (
        <Text tone="muted">Add your doctor, a ride and the people who should know first. With sync on, you both have them.</Text>
      )}
      <Button label="Add someone" icon="add" variant="ghost" size="md" onPress={() => edit({ kind: 'person' })} />

      <Card style={styles.list}>
        <ListRow icon="medkit" title="Emergency numbers" subtitle="Ambulance and other help" onPress={() => router.push('/care/help')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  big: { minHeight: 72 },
  list: { padding: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  flex: { flex: 1, minHeight: 48, justifyContent: 'center' },
  call: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
