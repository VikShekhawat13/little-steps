import { Ionicons } from '@expo/vector-icons';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  iconTone?: 'primary' | 'secondary' | 'accent' | 'danger';
  title: string;
  subtitle?: string;
  onPress?: () => void;
  /** Renders a switch instead of a chevron. */
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  right?: ReactNode;
  danger?: boolean;
};

export function ListRow({ icon, iconTone = 'primary', title, subtitle, onPress, toggle, right, danger }: Props) {
  const { c } = useTheme();
  const tones = {
    primary: [c.primarySoft, c.primary],
    secondary: [c.secondarySoft, c.secondary],
    accent: [c.accentSoft, c.accent],
    danger: [c.dangerSoft, c.danger],
  } as const;
  const [bg, fg] = tones[danger ? 'danger' : iconTone];

  const content = (
    <>
      <View style={[styles.icon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={fg} />
      </View>
      <View style={styles.text}>
        <Text variant="bodyStrong" tone={danger ? 'danger' : 'default'}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {toggle ? (
        <Switch
          accessibilityLabel={title}
          value={toggle.value}
          onValueChange={(v) => {
            haptic.tap();
            toggle.onChange(v);
          }}
          trackColor={{ true: c.primary, false: c.border }}
          thumbColor="#FFFFFF"
        />
      ) : (
        (right ?? (onPress ? <Ionicons name="chevron-forward" size={20} color={c.textMuted} /> : null))
      )}
    </>
  );

  if (!onPress || toggle) {
    return <View style={styles.row}>{content}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surfaceAlt }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    minHeight: 60,
  },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
});
