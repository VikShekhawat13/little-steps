import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { track } from '@/features/analytics/usage';
import { usePlan } from '@/features/plan/store';
import { SCREENS, styleOf, type ScreenKey, type ScreenStyle } from '@/features/settings/screens';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Pick the style of four screens. The other style is in the Family plan; whoever uses it keeps it. */
export function ScreenStylePicker() {
  const { c, shape } = useTheme();
  const saved = useSettings((s) => s.screenStyles);
  const setSetting = useSettings((s) => s.set);
  const { open } = usePlan();

  const choose = (key: ScreenKey, style: ScreenStyle) => {
    if (styleOf(saved, key) === style) return;
    void haptic.success();
    void setSetting('screenStyles', { ...saved, [key]: style });
    track('screen_style_changed', { screen: key, style });
  };

  return (
    <View style={styles.list}>
      {SCREENS.map((s) => {
        const current = styleOf(saved, s.key);
        return (
          <View key={s.key} style={styles.group}>
            <Text variant="bodyStrong">{s.title}</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel={s.title} style={styles.row}>
              {(['standard', 'other'] as const).map((style) => {
                const choice = s[style];
                const selected = current === style;
                const closed = style === 'other' && !open && !selected;
                return (
                  <Pressable
                    key={style}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, checked: selected }}
                    accessibilityLabel={`${choice.name}. ${choice.about}${closed ? '. In the Family plan' : ''}`}
                    onPress={() => (closed ? router.push({ pathname: '/plans', params: { reason: 'looks' } }) : choose(s.key, style))}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        borderRadius: shape.card,
                        backgroundColor: selected ? c.primarySoft : c.surface,
                        borderColor: selected ? c.primary : c.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text variant="bodyStrong">{choice.name}</Text>
                    <Text variant="small" tone="muted">
                      {closed ? 'In the Family plan' : choice.about}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.lg },
  group: { gap: space.xs },
  row: { flexDirection: 'row', gap: space.sm },
  option: { flex: 1, borderWidth: 2, padding: space.md, gap: 2 },
  pressed: { transform: [{ scale: 0.98 }] },
});
