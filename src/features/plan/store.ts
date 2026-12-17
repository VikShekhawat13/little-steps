import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useSettings } from '@/features/settings/store';
import { friendlyError, supabase, syncConfigured } from '@/sync/supabase';
import { isOpen, planState, readPlan, shouldStartTrial, type PlanState } from './plan';

/**
 * The limits of the free plan are off until the app is in the store and the Family plan can be bought.
 * A build without a server can't know anyone's plan, so it never has limits.
 */
const limited = syncConfigured && process.env.EXPO_PUBLIC_PLAN_LIMITS === 'on';

const EVERY = 6 * 3_600_000;
let askedAt = 0;

/** Asks the server which plan this family has. When that fails, the last answer stays. */
export async function refreshPlan(force = false): Promise<void> {
  if (!force && Date.now() - askedAt < EVERY) return;
  askedAt = Date.now();
  try {
    const { data, error } = await supabase().rpc('my_plan');
    const info = error ? null : readPlan(data);
    if (info) await useSettings.getState().set('plan', info);
    else askedAt = 0;
    // Paid, not confirmed yet; or a bought plan near its end: ask RevenueCat, through the server.
    if (useSettings.getState().purchaseToCheck) await checkPurchase(true);
    else if (info?.source === 'paid' && info.until && Date.parse(info.until) - Date.now() < 3 * 86_400_000) await checkPurchase(false);
  } catch {
    askedAt = 0; // Offline. Next time.
  }
}

/** Starts the 30 days for the whole family. */
export async function startPlanTrial(): Promise<void> {
  const { data, error } = await supabase().rpc('start_trial');
  if (error) throw new Error(friendlyError(error));
  const info = readPlan(data);
  if (!info) throw new Error('That didn’t work. Please try again later.');
  await useSettings.getState().set('plan', info);
}

/**
 * Signing up for a new family starts the 30 days by itself: no card, no commitment.
 * Called once a sign-in is complete. Returns true when the trial started now.
 */
export async function startTrialIfNew(now = Date.now()): Promise<boolean> {
  const s = useSettings.getState();
  if (!s.trialOnSignUp) return false;
  try {
    const { data } = await supabase().auth.getSession();
    if (!shouldStartTrial({ intent: true, createdAt: data.session?.user.created_at, now })) return false;
    await startPlanTrial();
    return true;
  } catch {
    // Offline or refused: the plan screen still offers it.
    return false;
  } finally {
    await s.set('trialOnSignUp', false);
  }
}

/**
 * Asks the server to check with RevenueCat: after buying or restoring (`mine`), or to pick up a renewal.
 * The server decides; the phone only shows its answer. False when it couldn't be asked.
 */
export async function checkPurchase(mine: boolean): Promise<boolean> {
  try {
    const { data, error } = await supabase().functions.invoke('plan-check', { body: { mine } });
    const info = error ? null : readPlan(data);
    if (!info) return false;
    await useSettings.getState().set('plan', info);
    if (mine) await useSettings.getState().set('purchaseToCheck', false);
    return true;
  } catch {
    return false;
  }
}

/** Signing out: the plan belongs to the account, not to the phone. */
export async function forgetPlan(): Promise<void> {
  askedAt = 0;
  await useSettings.getState().set('plan', null);
}

/** The plan as this phone knows it. Looks at the clock when the app is opened, not while someone is using it. */
export function usePlan(): PlanState & { open: boolean } {
  const info = useSettings((s) => s.plan);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setNow(Date.now());
    });
    return () => sub.remove();
  }, []);
  const state = planState(info, limited, now);
  return { ...state, open: isOpen(state) };
}
