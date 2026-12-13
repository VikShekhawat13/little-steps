import { router } from 'expo-router';

import { showToast } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { formatDuration } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { ACTIVITY, methodLabel, type ActivityMethod, type FeedMethod, type NappyMethod } from './labels';
import { deleteLog, dropTimer, logNow, longestBefore, resumeTimer, startTimer, stopTimer, type BabyLog, type TimerKind } from './repo';

/** What a tap on the Baby tab or on Today does: save, vibrate a little, say so, and offer Undo. */

const HOUR = 3_600_000;
/** A timer running longer than this was probably forgotten, so the app asks. It is not a limit. */
const LONG: Record<TimerKind['kind'], number> = { feed: 1.5 * HOUR, activity: 3 * HOUR, sleep: 14 * HOUR };

const undo = (run: () => Promise<unknown>) => ({ label: 'Undo', run: () => void run().then(() => showToast('Undone', 'arrow-undo')) });
/** "Tummy time", "Left breast" or the name the parent gave. */
export const nameOf = (x: { method: string | null; name?: string | null }) =>
  x.method === 'own' ? (x.name ?? ACTIVITY.own.label) : x.method === 'pump' ? 'Pumping' : (methodLabel(x.method) ?? 'Sleep');

export async function tapNow(childId: string, kind: 'feed' | 'nappy' | 'activity', method: FeedMethod | NappyMethod | ActivityMethod) {
  void haptic.strong();
  const id = await logNow(childId, kind, method);
  showToast(`${nameOf({ method })}${kind === 'nappy' ? ' nappy' : ''} saved`, 'checkmark-circle', undo(() => deleteLog(id)));
}

export async function tapTimer(childId: string, t: TimerKind) {
  void haptic.strong();
  const { id, started } = await startTimer(childId, t);
  if (!started) return showToast('Already running', 'timer');
  const asleep = t.kind === 'sleep';
  showToast(asleep ? 'Sweet dreams' : `${nameOf(t)} started`, asleep ? 'moon' : 'timer', undo(() => deleteLog(id)));
}

export async function tapStop(x: BabyLog) {
  void haptic.strong();
  const ms = Date.now() - Date.parse(x.at);
  if (ms > LONG[x.kind as TimerKind['kind']]) {
    const right = await confirm({
      title: `This ran for ${formatDuration(ms)}`,
      message: 'Is that right? If the timer was left running, you can put in the real time.',
      confirmLabel: 'Yes, save it',
      cancelLabel: 'Change the time',
    });
    if (!right) return router.push({ pathname: '/care/baby-log', params: { id: x.id } });
  }
  const before = x.kind === 'activity' ? await longestBefore(x) : null;
  await stopTimer(x.id);
  const back = undo(() => resumeTimer(x));
  if (x.kind === 'sleep') return showToast(new Date().getHours() >= 4 && new Date().getHours() < 12 ? 'Good morning, little one' : 'Hello again, little one', 'sunny', back);
  if (before && ms > before && ms >= 60_000) return showToast(`Longest ${nameOf(x).toLowerCase()} so far: ${formatDuration(ms)}`, 'heart', back);
  showToast(`${nameOf(x)}, ${formatDuration(ms)}. Saved`, 'checkmark-circle', back);
}

/** Only that it happened, not how long. */
export async function tapNoTimer(x: BabyLog) {
  void haptic.tap();
  await dropTimer(x.id);
  showToast(`${nameOf(x)} saved without a length`, 'checkmark-circle', undo(() => resumeTimer(x)));
}
