import { create } from 'zustand';

import { openDatabase } from '@/db/client';
import { followCount, forgetViewerKeys } from '@/features/circle/viewer';
import { getHousehold } from '@/features/household/repo';
import { watchIdleSession } from '@/features/kicks/idle';
import { startTrial } from '@/features/account/useAccount';
import { startCommonProps } from '@/features/analytics/common';
import { checkUsageConsent, watchUsage } from '@/features/analytics/usage';
import { flushSuggestions } from '@/features/suggestions/repo';
import { deleteEverything, getCurrentConsent } from '@/features/privacy/repo';
import { stopPendingRefresh, watchReminders } from '@/features/reminders/reminders';
import { useSettings } from '@/features/settings/store';
import { useSync } from '@/sync/store';

type BootState = {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  encrypted: boolean;
  hasConsent: boolean;
  hasHousehold: boolean;
  /** A relative's phone that follows at least one family (family circle). */
  hasCircle: boolean;
  boot: () => Promise<void>;
  /** Re-reads consent / household after onboarding steps. */
  refreshGate: () => Promise<void>;
  /** "Delete everything": erase the cloud copy (if synced), wipe the phone and start fresh. Throws if the cloud copy can't be deleted. */
  wipe: () => Promise<void>;
};

export const useBoot = create<BootState>((set, get) => ({
  status: 'loading',
  error: null,
  encrypted: false,
  hasConsent: false,
  hasHousehold: false,
  hasCircle: false,

  async boot() {
    set({ status: 'loading', error: null });
    try {
      const { encrypted } = await openDatabase();
      await useSettings.getState().load();
      set({ encrypted });
      await get().refreshGate();
      set({ status: 'ready' });
      watchReminders();
      watchIdleSession();
      startCommonProps();
      await checkUsageConsent().catch(() => undefined);
      watchUsage();
      if (!useSettings.getState().firstUsedAt) await useSettings.getState().set('firstUsedAt', new Date().toISOString());
      // Suggestions that waited for internet go once the sign-in is known.
      void useSync.getState().init().then(() => flushSuggestions());
    } catch (e) {
      set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  },

  async refreshGate() {
    const [consent, household, follows] = await Promise.all([getCurrentConsent(), getHousehold(), followCount()]);
    if (consent && household) await startTrial();
    set({ hasConsent: consent != null, hasHousehold: household != null, hasCircle: follows > 0 });
  },

  async wipe() {
    await useSync.getState().eraseCloud();
    stopPendingRefresh();
    await deleteEverything();
    await forgetViewerKeys();
    useSettings.getState().resetToDefaults();
    set({ hasConsent: false, hasHousehold: false, hasCircle: false });
    await get().boot();
  },
}));
