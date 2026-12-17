import { dbEvents } from '@/db/events';
import { listAppointments } from '@/features/appointments/repo';
import { getActivePregnancy } from '@/features/household/repo';
import { weekReadyTimes } from '@/features/highlights/highlights';
import { listScheduleItems } from '@/features/schedules/repo';
import { useSettings } from '@/features/settings/store';
import { cancelByKind, replaceReminders, scheduleWeeklyNotes } from '@/lib/notifications';
import { createSerialQueue } from '@/lib/serial';
import { refreshNotes } from '@/features/notify/refresh';

import { refreshBabyReminders } from './babyReminders';
import { planReminders } from './plan';

const serial = createSerialQueue();
const WATCHED = ['appointment', 'schedule_item', 'pregnancy', 'child', 'baby_log', 'checklist_item'];
let weeklyFor: string | null = null;

/** Sets this phone's notifications to match the data, or clears them when reminders are off. */
export function refreshReminders(): Promise<void> {
  return serial(async () => {
    // Baby reminders have their own switches (Baby reminders screen).
    await refreshBabyReminders();
    await refreshNotes(useSettings.getState().remindersEnabled);
    if (!useSettings.getState().remindersEnabled) {
      weeklyFor = null;
      await cancelByKind('pregnancy-week');
      await replaceReminders('planned', []);
      await replaceReminders('week-ready', []);
      return;
    }
    const [visits, schedule, pregnancy] = await Promise.all([listAppointments(), listScheduleItems(), getActivePregnancy()]);
    // Nothing about a pregnancy that is over or paused.
    const over = new Set(schedule.subjects.filter((s) => s.over).map((s) => s.id));
    const current = schedule.items.filter((i) => !over.has(i.subject_id));
    await replaceReminders('planned', planReminders(visits, current, new Date()));

    // The youngest baby; twins share their weeks. A few weeks ahead are enough: this runs at every start.
    const baby = schedule.subjects.find((s) => s.subject === 'child');
    const ready = baby && useSettings.getState().weeklyHighlights ? weekReadyTimes(baby.anchor, new Date()) : [];
    await replaceReminders(
      'week-ready',
      ready.map((at) => ({ at, title: 'Your week is ready to look back on', body: 'Open Little Steps when you have a quiet minute.' }))
    );

    const weekly = pregnancy?.status === 'active' ? pregnancy.due_date : 'none';
    if (weekly !== weeklyFor) {
      if (weekly === 'none') await cancelByKind('pregnancy-week');
      else await scheduleWeeklyNotes(weekly);
      weeklyFor = weekly;
    }
  });
}

let timer: ReturnType<typeof setTimeout> | null = null;
let watching = false;

/** Keeps notifications right whenever a date changes, also when the change came from the other phone. */
export function watchReminders() {
  const soon = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      refreshReminders().catch((e) => console.warn('[reminders] refresh failed', e));
    }, 800);
  };
  soon();
  if (watching) return;
  watching = true;
  dbEvents.subscribe((changed) => {
    if (WATCHED.some((t) => changed.has(t))) soon();
  });
}

/** Call before erasing data, so a pending refresh doesn't look for a database that is gone. */
export function stopPendingRefresh() {
  if (timer) clearTimeout(timer);
  timer = null;
  weeklyFor = null;
}
