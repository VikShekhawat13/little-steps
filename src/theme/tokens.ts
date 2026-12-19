export type ColorScheme = 'light' | 'dark';

/** The look of the app. Independent of light/dark: every look has both. */
export type Look = 'classic' | 'jungle' | 'crayon' | 'sky';

type Pair = readonly [background: string, foreground: string];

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
  cardBorder: string;
  shadow: string;
  /** Text and icons on the hero header. */
  onHero: string;
  /** Translucent chip behind icons on the hero header. */
  heroChip: string;
  /** Label on a button that sits on the hero (the button itself is onHero). */
  heroInk: string;
  /** Shortcut tiles on Today, in order. */
  tiles: readonly [Pair, Pair, Pair, Pair];
};

const classic: Record<ColorScheme, Palette> = {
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
    cardBorder: '#F1DDE2',
    shadow: '#B0607A',
    onHero: '#FFFFFF',
    heroChip: 'rgba(255,255,255,0.22)',
    heroInk: '#B8365A',
    tiles: [
      ['#FCE3EA', '#E0607E'],
      ['#ECE9FF', '#7C6CF2'],
      ['#DDF4EE', '#2FAE8F'],
      ['#FBEFF1', '#E59A2F'],
    ],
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
    cardBorder: '#3A3143',
    shadow: '#000000',
    onHero: '#FFFFFF',
    heroChip: 'rgba(255,255,255,0.22)',
    heroInk: '#8E4FA8',
    tiles: [
      ['#4A2633', '#F27A96'],
      ['#2F2950', '#9D90FF'],
      ['#1D3B35', '#4CCBAA'],
      ['#2B2433', '#F0B04F'],
    ],
  },
};

const jungle: Record<ColorScheme, Palette> = {
  light: {
    bg: '#F4F8EA',
    surface: '#FFFFFF',
    surfaceAlt: '#E8F0D9',
    border: '#D5E2C4',
    text: '#1B3A2B',
    textMuted: '#53695C',
    textOnPrimary: '#FFFFFF',
    primary: '#B23F0B',
    primarySoft: '#FFE6D6',
    secondary: '#1F6480',
    secondarySoft: '#DCEEF5',
    accent: '#1F6B43',
    accentSoft: '#DBF0DD',
    warning: '#8A5A00',
    danger: '#B3261E',
    dangerSoft: '#FBE4E1',
    overlay: 'rgba(10, 28, 18, 0.74)',
    gradient: ['#2C7A4F', '#2C7A4F', '#1F5C3B'],
    tabBar: '#FFFFFF',
    cardBorder: '#DCE6CC',
    shadow: '#2C5A3C',
    onHero: '#FFFFFF',
    heroChip: 'rgba(255,255,255,0.2)',
    heroInk: '#1F5C3B',
    tiles: [
      ['#FFE0CC', '#8A2F06'],
      ['#D6EAF2', '#1D4C60'],
      ['#D8EFD9', '#1C5A38'],
      ['#FFEDBF', '#6B4700'],
    ],
  },
  dark: {
    bg: '#0F1E17',
    surface: '#1A2D23',
    surfaceAlt: '#23392D',
    border: '#2F4A3B',
    text: '#F1F8EA',
    textMuted: '#A9C0B2',
    textOnPrimary: '#2B1400',
    primary: '#FFA24D',
    primarySoft: '#4A2A12',
    secondary: '#8CCBE2',
    secondarySoft: '#1D3F4C',
    accent: '#8FD9A3',
    accentSoft: '#1F4230',
    warning: '#FFD074',
    danger: '#FF9D91',
    dangerSoft: '#4A211C',
    overlay: 'rgba(0, 0, 0, 0.78)',
    gradient: ['#173F2B', '#173F2B', '#0F2C1E'],
    tabBar: '#14251C',
    cardBorder: '#2B4436',
    shadow: '#000000',
    onHero: '#F4FBEF',
    heroChip: 'rgba(255,255,255,0.16)',
    heroInk: '#173F2B',
    tiles: [
      ['#54290F', '#FFC79B'],
      ['#1D3F4C', '#B9E0EE'],
      ['#1F4A32', '#BDE8C6'],
      ['#4A3A10', '#FFE08A'],
    ],
  },
};

const crayon: Record<ColorScheme, Palette> = {
  light: {
    bg: '#FFF8E7',
    surface: '#FFFFFF',
    surfaceAlt: '#F6EDD3',
    border: '#DCCFA8',
    text: '#22305A',
    textMuted: '#5B6685',
    textOnPrimary: '#FFFFFF',
    primary: '#2450C4',
    primarySoft: '#DFE8FF',
    secondary: '#B5301D',
    secondarySoft: '#FFE3DC',
    accent: '#1F6B3D',
    accentSoft: '#DCF3E1',
    warning: '#8A5A00',
    danger: '#B3261E',
    dangerSoft: '#FFE3DF',
    overlay: 'rgba(20, 26, 48, 0.74)',
    gradient: ['#FFC93C', '#FFC93C', '#FFB72B'],
    tabBar: '#FFFFFF',
    cardBorder: '#22305A',
    shadow: '#22305A',
    onHero: '#22305A',
    heroChip: 'rgba(255,255,255,0.5)',
    heroInk: '#FFC93C',
    tiles: [
      ['#2450C4', '#FFFFFF'],
      ['#FFC93C', '#22305A'],
      ['#23703F', '#FFFFFF'],
      ['#BF3622', '#FFFFFF'],
    ],
  },
  // The sketchbook turns into a chalkboard at night, so nothing glares at 3 am.
  dark: {
    bg: '#141A30',
    surface: '#1F2745',
    surfaceAlt: '#2A3358',
    border: '#3A456F',
    text: '#FFF6DF',
    textMuted: '#B4BCD8',
    textOnPrimary: '#141A30',
    primary: '#FFD257',
    primarySoft: '#463C1C',
    secondary: '#FF9A86',
    secondarySoft: '#4C2A2C',
    accent: '#7BD59B',
    accentSoft: '#1F4435',
    warning: '#FFD257',
    danger: '#FF9A8F',
    dangerSoft: '#4C2226',
    overlay: 'rgba(0, 0, 0, 0.78)',
    gradient: ['#242E57', '#242E57', '#1B2343'],
    tabBar: '#1A213C',
    cardBorder: '#3A456F',
    shadow: '#000000',
    onHero: '#FFF6DF',
    heroChip: 'rgba(255,255,255,0.14)',
    heroInk: '#242E57',
    tiles: [
      ['#8FB0FF', '#141A30'],
      ['#FFD257', '#22305A'],
      ['#7BD59B', '#10251A'],
      ['#FF9A86', '#3A0E05'],
    ],
  },
};

const sky: Record<ColorScheme, Palette> = {
  light: {
    bg: '#F5F3FD',
    surface: '#FFFFFF',
    surfaceAlt: '#EEEBFB',
    border: '#D6D0EE',
    text: '#241F4D',
    textMuted: '#5C5682',
    textOnPrimary: '#FFFFFF',
    primary: '#5A45B8',
    primarySoft: '#E7E2FB',
    secondary: '#7D4A05',
    secondarySoft: '#FDEDCF',
    accent: '#1B6652',
    accentSoft: '#D9F1E8',
    warning: '#8A5A00',
    danger: '#B3261E',
    dangerSoft: '#FBE4E4',
    overlay: 'rgba(20, 16, 48, 0.76)',
    gradient: ['#2A2466', '#2A2466', '#3C3489'],
    tabBar: '#FFFFFF',
    cardBorder: '#DDD7F2',
    shadow: '#3C3489',
    onHero: '#F3F0FF',
    heroChip: 'rgba(255,255,255,0.18)',
    heroInk: '#3C3489',
    tiles: [
      ['#E2DCFB', '#42308F'],
      ['#FFE7B3', '#6A4300'],
      ['#D3EFE4', '#14523F'],
      ['#FADCE7', '#7F2349'],
    ],
  },
  dark: {
    bg: '#110F24',
    surface: '#1D1A38',
    surfaceAlt: '#28244A',
    border: '#3B3664',
    text: '#F2EFFF',
    textMuted: '#B7B1D8',
    textOnPrimary: '#241800',
    primary: '#FFCB6B',
    primarySoft: '#43351A',
    secondary: '#B9ADFF',
    secondarySoft: '#312A5E',
    accent: '#7FD8B8',
    accentSoft: '#1B4038',
    warning: '#FFCB6B',
    danger: '#FF9D9D',
    dangerSoft: '#4A2230',
    overlay: 'rgba(0, 0, 0, 0.78)',
    gradient: ['#1E1A4A', '#1E1A4A', '#2B2566'],
    tabBar: '#17142D',
    cardBorder: '#3B3664',
    shadow: '#000000',
    onHero: '#F3F0FF',
    heroChip: 'rgba(255,255,255,0.16)',
    heroInk: '#1E1A4A',
    tiles: [
      ['#352C70', '#D9D2FF'],
      ['#4A3A14', '#FFDF9B'],
      ['#1C463C', '#B8EBD8'],
      ['#4D2439', '#FFC6DA'],
    ],
  },
};

/** Little Sky once baby is here, by day. In the evening, and in dark mode, it is night again. */
export const skyMorning: Palette = {
  bg: '#FFF8F2',
  surface: '#FFFFFF',
  surfaceAlt: '#FCEBDF',
  border: '#F1D8C7',
  text: '#43210F',
  textMuted: '#76503F',
  textOnPrimary: '#FFFFFF',
  primary: '#AE3A17',
  primarySoft: '#FFE7DC',
  secondary: '#8A2F58',
  secondarySoft: '#FCE4EE',
  accent: '#1B6649',
  accentSoft: '#DCF2E6',
  warning: '#8A5A00',
  danger: '#B3261E',
  dangerSoft: '#FBE4E1',
  overlay: 'rgba(48, 24, 12, 0.74)',
  gradient: ['#FFC6AB', '#FFC6AB', '#FFDB97'],
  tabBar: '#FFFFFF',
  cardBorder: '#F5DFD0',
  shadow: '#A85A38',
  onHero: '#4A1B0C',
  heroChip: 'rgba(255,255,255,0.5)',
  heroInk: '#FFDB97',
  tiles: [
    ['#FFDCCB', '#842A0E'],
    ['#FFEBBB', '#6A4300'],
    ['#D7F0E2', '#14523A'],
    ['#FADCE7', '#7F2349'],
  ],
};

/** The five groups on the Baby tab: soft behind text, strong for the day strip and outlines. The same in every look. */
export const groupColors: Record<ColorScheme, Record<'eat' | 'sleep' | 'care' | 'play' | 'health', { soft: string; strong: string }>> = {
  light: {
    eat: { soft: '#FBE1EA', strong: '#D4537E' },
    sleep: { soft: '#E9E7FB', strong: '#7F77DD' },
    care: { soft: '#F8E9D2', strong: '#BA7517' },
    play: { soft: '#D8F1E8', strong: '#188A65' },
    health: { soft: '#DEEDFB', strong: '#378ADD' },
  },
  dark: {
    eat: { soft: '#4A2633', strong: '#F08AAC' },
    sleep: { soft: '#2F2950', strong: '#A9A2FF' },
    care: { soft: '#43321A', strong: '#E5A94C' },
    play: { soft: '#1D3B35', strong: '#4CCBAA' },
    health: { soft: '#1E3448', strong: '#78B6F5' },
  },
};

export const palettes: Record<Look, Record<ColorScheme, Palette>> = { classic, jungle, crayon, sky };

/** How chunky things are in each look. */
export type Shape = { card: number; cardBorder: number; button: number };

export const shapes: Record<Look, Shape> = {
  classic: { card: 24, cardBorder: 1, button: 999 },
  jungle: { card: 26, cardBorder: 1.5, button: 999 },
  crayon: { card: 16, cardBorder: 2, button: 16 },
  sky: { card: 28, cardBorder: 1, button: 999 },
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
