import { Pressable, StyleSheet, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

export type ChipOption<T extends string> = { value: T; label: string; emoji?: string };

type Props<T extends string> = {
  label?: string;
  options: readonly ChipOption<T>[];
  value: T | null;
  /** Tapping the selected chip again clears it (every choice is optional). */
  onChange: (value: T | null) => void;
  compact?: boolean;
};

/** Optional single choice shown as friendly pills. */
export function ChipGroup<T extends string>({ label, options, value, onChange, compact }: Props<T>) {
  const { c } = useTheme();
  return (
    <View style={styles.wrap}>
      {label ? (
        <Text variant="small" tone="muted">
          {label}
        </Text>
      ) : null}
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={o.label}
              hitSlop={4}
              onPress={() => {
                haptic.tap();
                onChange(selected ? null : o.value);
              }}
              style={({ pressed }) => [
                styles.chip,
                compact && styles.compact,
                {
                  backgroundColor: selected ? c.primary : c.surface,
                  borderColor: selected ? c.primary : c.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text variant="bodyStrong" style={{ color: selected ? c.textOnPrimary : c.text }}>
                {o.emoji ? `${o.emoji} ` : ''}
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: 38, paddingHorizontal: space.md },
  pressed: { transform: [{ scale: 0.96 }] },
});
