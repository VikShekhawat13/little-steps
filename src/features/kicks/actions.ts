import { router } from 'expo-router';

import { showToast } from '@/components/ui';
import { startOrResumeSession } from './repo';

/** Starts a session (or picks up the running one) and opens the counting screen. */
export async function openKickSession() {
  try {
    await startOrResumeSession();
    router.push('/kick/session');
  } catch (e) {
    showToast(e instanceof Error ? e.message : 'Could not start a session', 'alert-circle');
  }
}
