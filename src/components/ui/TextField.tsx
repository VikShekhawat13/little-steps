import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fonts, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  hint?: string;
  error?: string;
  /** Shows a live character counter when set. */
  maxLength?: number;
};

export function TextField({ label, hint, error, maxLength, value, ...rest }: Props) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? c.danger : focused ? c.primary : c.border;

  return (
    <View style={styles.wrap}>
      <Text variant="small" tone="muted">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={c.textMuted}
        value={value}
        maxLength={maxLength}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          styles.input,
          { color: c.text, backgroundColor: c.surface, borderColor },
          rest.multiline && styles.multiline,
        ]}
        {...rest}
      />
      <View style={styles.meta}>
        <Text variant="small" tone={error ? 'danger' : 'muted'} style={styles.flex}>
          {error ?? hint ?? ''}
        </Text>
        {maxLength ? (
          <Text variant="small" tone="muted">
            {(value ?? '').length}/{maxLength}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  input: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    minHeight: 54,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
  },
  multiline: { minHeight: 96, paddingTop: space.md, textAlignVertical: 'top' },
  meta: { flexDirection: 'row', gap: space.sm, minHeight: 18 },
  flex: { flex: 1 },
});
