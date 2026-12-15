import { styleOf, type ScreenKey, type ScreenStyle } from './screens';
import { useSettings } from './store';

/**
 * Which style this screen shows. Somebody who chose the other style keeps it when a plan ends, as with the themes.
 */
export function useScreenStyle(key: ScreenKey): ScreenStyle {
  return styleOf(useSettings((s) => s.screenStyles), key);
}
