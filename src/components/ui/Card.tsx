import { Pressable, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = ViewProps & {
  onPress?: () => void;
  tone?: 'surface' | 'primary' | 'secondary' | 'accent';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Card({ onPress, tone = 'surface', style, children, accessibilityLabel, ...rest }: Props) {
  const { c, scheme, shape } = useTheme();
  const bg = {
    surface: c.surface,
    primary: c.primarySoft,
    secondary: c.secondarySoft,
    accent: c.accentSoft,
  }[tone];
  const base = [
    styles.card,
    {
      backgroundColor: bg,
      borderColor: tone === 'surface' ? c.cardBorder : bg,
      borderRadius: shape.card,
      borderWidth: shape.cardBorder,
    },
    scheme === 'light' && tone === 'surface' ? [styles.shadow, { shadowColor: c.shadow }] : null,
    style,
  ];

  if (!onPress) {
    return (
      <View style={base} {...rest}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [base, pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 }]}
      {...rest}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.lg,
  },
  shadow: {
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
});
