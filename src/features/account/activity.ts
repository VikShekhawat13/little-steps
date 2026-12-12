import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { useSettings } from '@/features/settings/store';
import { supabase } from '@/sync/supabase';

/** The Monday of this week (UTC), the same as the server works out. */
export function weekStart(now: number): string {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

let busy = false;

/**
 * Tells the server once a week that this account still uses the app, and which version. Nothing else:
 * not the day, not what was opened. Failing is fine; it is tried again the next time the app is opened.
 */
export async function markActive(now = Date.now()): Promise<void> {
  // Development must not count as a family.
  if (busy || (__DEV__ && process.env.NODE_ENV !== 'test')) return;
  const version = Constants.expoConfig?.version ?? '';
  const mark = `${weekStart(now)} ${version}`;
  const settings = useSettings.getState();
  if (settings.activeMark === mark) return;
  busy = true;
  try {
    const { error } = await supabase().rpc('mark_active', { p_version: version, p_platform: Platform.OS });
    if (!error) await settings.set('activeMark', mark);
  } catch {
    // Offline. Next time.
  } finally {
    busy = false;
  }
}
