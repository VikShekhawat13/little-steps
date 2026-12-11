import { useColorScheme } from 'react-native';

import { useSettings } from '@/features/settings/store';
import { palettes, type ColorScheme } from './tokens';

export function useScheme(): ColorScheme {
  const system = useColorScheme();
  const pref = useSettings((s) => s.theme);
  if (pref === 'light' || pref === 'dark') return pref;
  return system === 'dark' ? 'dark' : 'light';
}

export function useTheme() {
  const scheme = useScheme();
  return { scheme, c: palettes[scheme] };
}
