import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useSettings } from '@/features/settings/store';
import { syncConfigured } from '@/sync/supabase';
import { useSync } from '@/sync/store';
import { accountState, oneMoreDay, type AccountState } from './trial';

/** Where this phone stands with its account. Looks at the clock when the app is opened, not while someone is using it. */
export function useAccount(): AccountState {
  const checked = useSync((s) => s.checked);
  const status = useSync((s) => s.status);
  const startedAt = useSettings((s) => s.trialStartedAt);
  const extraUntil = useSettings((s) => s.trialExtraUntil);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setNow(Date.now());
    });
    return () => sub.remove();
  }, []);

  return accountState({
    configured: syncConfigured,
    checked,
    signedIn: status === 'on' || status === 'signed_in',
    startedAt,
    extraUntil,
    now,
  });
}

/** The five days start when setup is done, or at the first start of this version for families who already use the app. */
export async function startTrial(): Promise<void> {
  const s = useSettings.getState();
  if (syncConfigured && !s.trialStartedAt) await s.set('trialStartedAt', new Date().toISOString());
}

/** Signing in didn't work, for example because no email arrived: ask again tomorrow. */
export const giveOneMoreDay = () => useSettings.getState().set('trialExtraUntil', oneMoreDay(Date.now()));
