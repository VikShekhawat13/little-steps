import { accountState } from '@/features/account/trial';
import { planState } from '@/features/plan/plan';
import { useSettings } from '@/features/settings/store';
import { syncConfigured } from '@/sync/supabase';
import { useSync } from '@/sync/store';
import { type CommonProps } from './events';
import { setCommonProps } from './usage';

/** Where this phone stands, for every event: no account, trial (and which day), signed in; free or Family plan. */
export function readCommon(now = Date.now()): CommonProps {
  const s = useSettings.getState();
  const sync = useSync.getState();
  const a = accountState({
    configured: syncConfigured,
    checked: sync.checked,
    signedIn: sync.status === 'on' || sync.status === 'signed_in',
    startedAt: s.trialStartedAt,
    extraUntil: s.trialExtraUntil,
    now,
  });
  const p = planState(s.plan, false, now);
  const plan = !p.family ? 'free' : p.source === 'trial' ? 'family_trial' : p.source === 'gift' ? 'family_gift' : 'family';
  if (a.phase === 'trial') return { account: 'trial', plan, trial_day: String(Math.min(5, Math.max(1, 6 - a.daysLeft))) };
  const account = a.phase === 'signed_in' ? 'signed_in' : a.phase === 'needed' ? 'needed' : 'none';
  return { account, plan };
}

export const startCommonProps = () => setCommonProps(() => readCommon());
