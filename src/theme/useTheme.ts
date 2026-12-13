import { useColorScheme } from 'react-native';

import { useSettings } from '@/features/settings/store';
import { groupColors, palettes, shapes, type ColorScheme } from './tokens';

export function useScheme(): ColorScheme {
  const system = useColorScheme();
  const pref = useSettings((s) => s.theme);
  if (pref === 'light' || pref === 'dark') return pref;
  return system === 'dark' ? 'dark' : 'light';
}

export function useTheme() {
  const scheme = useScheme();
  const saved = useSettings((s) => s.look);
  // A value from a newer version of the app could be unknown here.
  const look = saved in palettes ? saved : 'classic';
  return { scheme, look, c: palettes[look][scheme], groups: groupColors[scheme], shape: shapes[look] };
}
