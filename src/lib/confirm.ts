import { Alert, Platform } from 'react-native';

/**
 * A yes/no question that works on phones and in the web preview.
 * Resolves true when the user picks the confirm button.
 */
export function confirm(opts: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.(`${opts.title}\n\n${opts.message}`) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      opts.title,
      opts.message,
      [
        { text: opts.cancelLabel ?? 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: opts.confirmLabel, style: opts.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

/** Save, discard, or go back to what you were doing. Null: cancelled. */
export function askSave(opts: { title: string; message: string }): Promise<'save' | 'discard' | null> {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${opts.title}\n\nSave it?`)) return Promise.resolve('save');
    return Promise.resolve(globalThis.confirm?.('Discard it?') ? 'discard' : null);
  }
  return new Promise((resolve) => {
    Alert.alert(
      opts.title,
      opts.message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        { text: 'Discard', style: 'destructive', onPress: () => resolve('discard') },
        { text: 'Save', onPress: () => resolve('save') },
      ],
      { cancelable: true, onDismiss: () => resolve(null) }
    );
  });
}
