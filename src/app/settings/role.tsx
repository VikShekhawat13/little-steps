import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button, Card, Screen, showToast, Text, TextField } from '@/components/ui';
import { stageOf, useHousehold } from '@/features/household/repo';
import { RolePicker } from '@/features/people/RolePicker';
import { useSettings } from '@/features/settings/store';
import { space } from '@/theme/tokens';

/** This phone's parent: their name (only on this phone) and who they are in the family. */
export default function RoleSettings() {
  const expecting = stageOf(useHousehold().data) !== 'parent';
  const saved = useSettings((s) => s.myName);
  const set = useSettings((s) => s.set);
  const [name, setName] = useState(saved ?? '');
  const changed = name.trim() !== (saved ?? '');

  const saveName = async () => {
    await set('myName', name.trim() || null);
    await set('nameAsked', true);
    showToast('Saved', 'checkmark-circle');
  };

  return (
    <Screen noTopInset>
      <Card style={styles.card}>
        <TextField
          label="What should we call you?"
          placeholder="Your first name or a nickname"
          value={name}
          onChangeText={setName}
          maxLength={40}
          autoCapitalize="words"
          hint="For your greeting on Today. It stays on this phone."
        />
        <Button label="Save name" size="md" disabled={!changed} onPress={() => void saveName()} />
      </Card>
      <Text variant="heading">Who’s using this phone?</Text>
      <Text tone="muted">
        {expecting ? 'It only changes what you see first on Today.' : 'It is shown next to the names and letters you write.'} You can both do everything.
      </Text>
      <Card>
        <RolePicker expecting={expecting} onDone={() => showToast('Saved', 'checkmark-circle')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
});
