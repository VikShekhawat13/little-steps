import { getDatabase } from '@/db/client';
import { listAppointments } from '@/features/appointments/repo';
import { getActivePregnancy, listChildren } from '@/features/household/repo';
import { calmAfterBirth } from '@/features/plan/plan';
import { listScheduleItems } from '@/features/schedules/repo';
import { useSettings } from '@/features/settings/store';
import { replaceReminders } from '@/lib/notifications';
import { useSync } from '@/sync/store';

import type { NoteKind } from './kinds';
import {
  DIARY_PAUSE_AFTER,
  diaryIgnored,
  limitGentle,
  planBackup,
  planBag,
  planDiary,
  planDueToday,
  planFirsts,
  planKicks,
  planLetter,
  planSleepLong,
  planTrialEnd,
  planVisitAfter,
  planVisitAsk,
  type Note,
} from './plan';
import { registerPush } from './push';

/** The kinds this file plans. Cleared together when reminders are off. */
const KINDS: NoteKind[] = ['visit-ask', 'visit-after', 'due-today', 'diary', 'kicks', 'letter', 'firsts', 'bag', 'backup', 'sleep-long', 'trial'];

async function bagOpen(): Promise<boolean> {
  const row = await getDatabase().db.getFirstAsync<{ open: number }>(
    `SELECT COUNT(*) AS open FROM checklist_item i JOIN checklist c ON c.id = i.checklist_id
     WHERE c.kind = 'hospital_bag' AND c.deleted_at IS NULL AND i.deleted_at IS NULL AND i.done = 0`
  );
  return (row?.open ?? 0) > 0;
}

async function runningSleeps(): Promise<{ id: string; at: string }[]> {
  return getDatabase().db.getAllAsync<{ id: string; at: string }>(
    "SELECT id, at FROM baby_log WHERE kind = 'sleep' AND ended_at IS NULL AND deleted_at IS NULL"
  );
}

/**
 * Plans the notifications added in 0.16.0. Called from refreshReminders, one at a time.
 * Nothing new starts on a phone set up before, until the parent chose on Today.
 */
export async function refreshNotes(remindersOn: boolean, now = new Date()): Promise<void> {
  // The partner's and family's alerts come by push: the server needs to know what's on.
  void registerPush();
  const s = () => useSettings.getState();
  if (!remindersOn || s().notifyChoice == null) {
    for (const k of KINDS) await replaceReminders(k, []);
    return;
  }

  // The diary pauses itself after three evenings left alone. Today offers to turn it back on.
  if (s().diaryAt != null && diaryIgnored(s().diarySent, s().diaryAnswered, now) >= DIARY_PAUSE_AFTER) {
    await s().set('diaryAt', null);
    await s().set('diaryPaused', true);
    await s().set('diarySent', []);
  }

  const [visits, schedule, pregnancy, children] = await Promise.all([listAppointments(), listScheduleItems(), getActivePregnancy(), listChildren()]);
  const over = new Set(schedule.subjects.filter((x) => x.over).map((x) => x.id));
  const items = schedule.items.filter((i) => !over.has(i.subject_id));
  const dueDate = pregnancy?.status === 'active' ? pregnancy.due_date : null;
  const youngest = [...children].sort((a, b) => b.birth_date.localeCompare(a.birth_date))[0] ?? null;
  const q = { quietFrom: s().quietFrom, quietTo: s().quietTo };
  const syncOn = useSync.getState().status === 'on';

  const all: Note[] = limitGentle(
    [
      ...planVisitAsk(visits, now),
      ...planVisitAfter(visits, q, now),
      ...planDueToday(items, now),
      ...planDiary(s().diaryAt, now),
      ...planKicks(s().kickAt, dueDate, now),
      ...planLetter(s().letterMonthly, now),
      ...planFirsts(s().firstsMonthly, youngest, now),
      ...planBackup(s().backupMonthly && !syncOn, now),
      ...planBag(dueDate, dueDate ? await bagOpen() : false, now),
      ...(children.length ? planSleepLong(await runningSleeps(), q, now) : []),
      ...planTrialEnd(s().plan?.plan === 'family' && s().plan?.source === 'trial' ? s().plan!.until : null, (d) => calmAfterBirth(youngest?.birth_date, d.getTime()), now),
    ],
    q
  );

  for (const k of KINDS) await replaceReminders(k, all.filter((n) => n.kind === k));

  // Remember when the diary notes come, to count the ones left alone. Keep those that already came.
  const diary = all.filter((n) => n.kind === 'diary').map((n) => n.at.toISOString());
  const came = s().diarySent.filter((t) => Date.parse(t) <= now.getTime());
  const sent = [...new Set([...came, ...diary])].slice(-10);
  if (JSON.stringify(sent) !== JSON.stringify(s().diarySent)) await s().set('diarySent', sent);
}

/** The parent answered a diary note, here or on Today: it is welcome. */
export async function diaryAnswered(now = new Date()): Promise<void> {
  await useSettings.getState().set('diaryAnswered', now.toISOString());
}
