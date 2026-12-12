import { Ionicons } from '@expo/vector-icons';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

type Props = {
  checked: boolean;
  onToggle: () => void;
  title: string;
  subtitle?: string;
  /** Small label under the text, e.g. where a vaccine comes from. */
  tag?: ReactNode;
  /** Tapping the text opens the details; the box always ticks. */
  onPress?: () => void;
  /** Cross the text out when ticked. */
  strike?: boolean;
  right?: ReactNode;
};

/** A line with a tick box. The box and the text are separate, comfortably large targets. */
export function CheckRow({ checked, onToggle, title, subtitle, tag, onPress, strike = true, right }: Props) {
  const { c } = useTheme();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={title}
        onPress={() => {
          void (checked ? haptic.tap() : haptic.success());
          onToggle();
        }}
        style={styles.boxArea}
      >
        <View style={[styles.box, { borderColor: checked ? c.primary : c.textMuted, backgroundColor: checked ? c.primary : 'transparent' }]}>
          {checked ? <Ionicons name="checkmark" size={18} color={c.textOnPrimary} /> : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={onPress ? `Edit ${title}` : undefined}
        disabled={!onPress}
        onPress={() => {
          void haptic.tap();
          onPress?.();
        }}
        style={({ pressed }) => [styles.text, pressed && { opacity: 0.7 }]}
      >
        <View style={styles.flex}>
          <Text variant="bodyStrong" tone={checked ? 'muted' : 'default'} style={checked && strike ? styles.strike : null}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="small" tone="muted">
              {subtitle}
            </Text>
          ) : null}
          {tag}
        </View>
        {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={c.textMuted} /> : null)}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  boxArea: { width: 52, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  box: { width: 28, height: 28, borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, paddingRight: space.md, minHeight: 52 },
  flex: { flex: 1, gap: 2, alignItems: 'flex-start' },
  strike: { textDecorationLine: 'line-through' },
});
