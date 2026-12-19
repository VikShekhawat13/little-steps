import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = {
  title: string;
  subtitle?: string;
  /** Leave out in the preview of a ready-made list: there is nothing to tick yet. */
  checked?: boolean;
  onToggle?: () => void;
  /** Opens the details to change the text, date or price. */
  onEdit?: () => void;
  /** The number, with − and +. `undefined`: this item has no number. */
  quantity?: number | null;
  onQuantity?: (n: number | null) => void;
  note?: string | null;
  onDelete: () => void;
};

/** One line of a checklist: tick, text, how many, know more, delete. */
export function ItemRow({ title, subtitle, checked, onToggle, onEdit, quantity, onQuantity, note, onDelete }: Props) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const n = quantity ?? 0;
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {onToggle ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!checked }}
            accessibilityLabel={title}
            onPress={() => {
              void (checked ? haptic.tap() : haptic.success());
              onToggle();
            }}
            style={styles.tap}
          >
            <View style={[styles.box, { borderColor: checked ? c.primary : c.textMuted, backgroundColor: checked ? c.primary : 'transparent' }]}>
              {checked ? <Ionicons name="checkmark" size={18} color={c.textOnPrimary} /> : null}
            </View>
          </Pressable>
        ) : (
          <View style={styles.dotArea}>
            <View style={[styles.dot, { backgroundColor: c.primary }]} />
          </View>
        )}
        <Pressable
          accessibilityRole={onEdit ? 'button' : undefined}
          accessibilityLabel={onEdit ? `Edit ${title}` : undefined}
          disabled={!onEdit}
          onPress={onEdit}
          style={({ pressed }) => [styles.text, pressed && styles.pressed]}
        >
          <Text variant="bodyStrong" tone={checked ? 'muted' : 'default'} style={checked ? styles.strike : null}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="small" tone="muted">
              {subtitle}
            </Text>
          ) : null}
        </Pressable>
        {note ? (
          <IconTap
            icon={open ? 'information-circle' : 'information-circle-outline'}
            color={c.secondary}
            label={`Know more about ${title}`}
            expanded={open}
            onPress={() => setOpen((o) => !o)}
          />
        ) : null}
        <IconTap icon="trash-outline" color={c.danger} label={`Delete ${title}`} onPress={onDelete} />
      </View>
      {quantity !== undefined && onQuantity ? (
        <View style={styles.count}>
          <Text variant="small" tone="muted">
            How many
          </Text>
          <IconTap icon="remove-circle-outline" color={c.primary} label={`One less: ${title}`} disabled={!n} onPress={() => onQuantity(n > 1 ? n - 1 : null)} />
          <Text variant="bodyStrong" align="center" style={[styles.number, { backgroundColor: c.surfaceAlt }]}>
            {quantity ?? '–'}
          </Text>
          <IconTap icon="add-circle-outline" color={c.primary} label={`One more: ${title}`} disabled={n >= 999} onPress={() => onQuantity(n + 1)} />
        </View>
      ) : null}
      {open && note ? (
        <View style={[styles.note, { backgroundColor: c.secondarySoft }]}>
          <Text variant="small">{note}</Text>
        </View>
      ) : null}
    </View>
  );
}

type IconTapProps = {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  expanded?: boolean;
};

function IconTap({ icon, color, label, onPress, disabled, expanded }: IconTapProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, expanded }}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed, disabled && styles.off]}
    >
      <Ionicons name={icon} size={22} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  tap: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  box: { width: 28, height: 28, borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dotArea: { width: 28, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { flex: 1, gap: 2, paddingVertical: space.sm, minHeight: 48, justifyContent: 'center' },
  strike: { textDecorationLine: 'line-through' },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  off: { opacity: 0.3 },
  count: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingRight: space.sm },
  number: { minWidth: 44, borderRadius: radius.sm, paddingVertical: space.xs, overflow: 'hidden' },
  note: { marginHorizontal: space.sm, marginBottom: space.sm, padding: space.md, borderRadius: radius.md },
});
