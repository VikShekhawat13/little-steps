import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';
import { Button } from './Button';
import { TextField } from './TextField';

/** One line to type in plus an Add button. Stays open so several things can be added in a row. */
export function AddField({
  label,
  placeholder,
  maxLength = 120,
  buttonLabel = 'Add',
  onAdd,
}: {
  label: string;
  placeholder?: string;
  maxLength?: number;
  buttonLabel?: string;
  onAdd: (text: string) => Promise<unknown>;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await onAdd(text);
      setText('');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View>
      <TextField
        label={label}
        placeholder={placeholder}
        value={text}
        onChangeText={setText}
        maxLength={maxLength}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={() => void add()}
      />
      <Button
        label={buttonLabel}
        icon="add"
        variant="secondary"
        size="md"
        disabled={!text.trim()}
        loading={busy}
        onPress={() => void add()}
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({ button: { alignSelf: 'flex-start', marginTop: space.xs } });
