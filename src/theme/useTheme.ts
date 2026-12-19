import { useColorScheme } from 'react-native';

import { useSettings } from '@/features/settings/store';
import { isNightHour } from '@/components/looks/sky';
import { groupColors, palettes, shapes, skyMorning, type ColorScheme } from './tokens';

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
  // Little Sky: the sun is up by day once baby is here.
  const baby = useSettings((s) => s.skyMorning);
  const morning = look === 'sky' && scheme === 'light' && baby && !isNightHour(new Date().getHours());
  return { scheme, look, c: morning ? skyMorning : palettes[look][scheme], groups: groupColors[scheme], shape: shapes[look] };
}
