import { Text as RNText, type TextProps } from 'react-native';

import { type as typeScale, type TypeVariant } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = TextProps & {
  variant?: TypeVariant;
  tone?: 'default' | 'muted' | 'primary' | 'secondary' | 'accent' | 'danger' | 'onPrimary' | 'onHero';
  align?: 'left' | 'center' | 'right';
};

export function Text({ variant = 'body', tone = 'default', align, style, ...rest }: Props) {
  const { c } = useTheme();
  const color = {
    default: c.text,
    muted: c.textMuted,
    primary: c.primary,
    secondary: c.secondary,
    accent: c.accent,
    danger: c.danger,
    onPrimary: c.textOnPrimary,
    onHero: c.onHero,
  }[tone];
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      style={[typeScale[variant], { color, textAlign: align }, style]}
      {...rest}
    />
  );
}
