export type ColorScheme = 'light' | 'dark';

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textOnPrimary: string;
  primary: string;
  primarySoft: string;
  secondary: string;
  secondarySoft: string;
  accent: string;
  accentSoft: string;
  warning: string;
  danger: string;
  dangerSoft: string;
  overlay: string;
  gradient: readonly [string, string, string];
  tabBar: string;
};

export const palettes: Record<ColorScheme, Palette> = {
  light: {
    bg: '#FFF6F4',
    surface: '#FFFFFF',
    surfaceAlt: '#FBEFF1',
    border: '#F1DDE2',
    text: '#2B1F2E',
    textMuted: '#7D6C80',
    textOnPrimary: '#FFFFFF',
    primary: '#E0607E',
    primarySoft: '#FCE3EA',
    secondary: '#7C6CF2',
    secondarySoft: '#ECE9FF',
    accent: '#2FAE8F',
    accentSoft: '#DDF4EE',
    warning: '#E59A2F',
    danger: '#D64545',
    dangerSoft: '#FBE4E4',
    overlay: 'rgba(23, 15, 28, 0.72)',
    gradient: ['#FF9A8B', '#E0607E', '#9B7BF2'],
    tabBar: '#FFFFFF',
  },
  dark: {
    bg: '#17131C',
    surface: '#221C29',
    surfaceAlt: '#2B2433',
    border: '#3A3143',
    text: '#F6EEF7',
    textMuted: '#B3A3B8',
    textOnPrimary: '#FFFFFF',
    primary: '#F27A96',
    primarySoft: '#4A2633',
    secondary: '#9D90FF',
    secondarySoft: '#2F2950',
    accent: '#4CCBAA',
    accentSoft: '#1D3B35',
    warning: '#F0B04F',
    danger: '#F06A6A',
    dangerSoft: '#4A2323',
    overlay: 'rgba(0, 0, 0, 0.78)',
    gradient: ['#C2577A', '#8E4FA8', '#5A4FCF'],
    tabBar: '#1D1823',
  },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

export const fonts = {
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
} as const;

export const type = {
  display: { fontFamily: fonts.heavy, fontSize: 32, lineHeight: 38 },
  title: { fontFamily: fonts.heavy, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, letterSpacing: 0.6 },
} as const;

export type TypeVariant = keyof typeof type;
