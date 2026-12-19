import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, showToast, Text, TextField } from '@/components/ui';
import { stageOf, useHousehold } from '@/features/household/repo';
import { RolePicker } from '@/features/people/RolePicker';
import { useSettings } from '@/features/settings/store';
import { space } from '@/theme/tokens';

/** True while Today still asks this phone's parent about themself. Other questions wait until then. */
export function useAboutOpen(): boolean {
  const nameAsked = useSettings((s) => s.nameAsked);
  const roleAsked = useSettings((s) => s.roleAsked);
  return !nameAsked || !roleAsked;
}

/**
 * "About you", for phones set up before it was part of setup, and after joining a family from More
 * (the role starts again there). The name stays on this phone; the role marks names and letters.
 */
export function AboutCard() {
  const open = useAboutOpen();
  const nameAsked = useSettings((s) => s.nameAsked);
  const roleAsked = useSettings((s) => s.roleAsked);
  const set = useSettings((s) => s.set);
  const { data } = useHousehold();
  const [name, setName] = useState('');
  if (!open) return null;

  const saveName = async () => {
    await set('myName', name.trim() || null);
    await set('nameAsked', true);
    if (name.trim()) showToast(`Hello, ${name.trim()}`, 'heart');
  };
  const skip = async () => {
    await set('nameAsked', true);
    await set('roleAsked', true);
  };

  return (
    <Card style={styles.card}>
      <Text variant="heading">About you</Text>
      <Text variant="small" tone="muted">
        Only for this phone. Your partner answers on theirs. Change it any time in Profile → Who are you.
      </Text>
      {nameAsked ? null : (
        <View style={styles.gap}>
          <TextField
            label="What should we call you?"
            placeholder="Your first name or a nickname"
            value={name}
            onChangeText={setName}
            maxLength={40}
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={() => void saveName()}
          />
          <Button label="Save" size="md" disabled={!name.trim()} onPress={() => void saveName()} />
        </View>
      )}
      {roleAsked ? null : (
        <View style={styles.gap}>
          <Text variant="bodyStrong">Who’s using this phone?</Text>
          <RolePicker expecting={stageOf(data) !== 'parent'} onDone={() => showToast('Lovely. This is your Today now', 'heart')} />
        </View>
      )}
      <Button label="Skip" variant="ghost" size="md" onPress={() => void skip()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  gap: { gap: space.sm },
});
