import { getDatabase } from '@/db/client';
import { listAppointments } from '@/features/appointments/repo';
import { lastFeedTimes, listWaiting, markAsked, medicinesWithReminder } from '@/features/baby/repo';
import { listChildren } from '@/features/household/repo';
import { useSettings } from '@/features/settings/store';
import { replaceReminders } from '@/lib/notifications';
import { planAfterVisits, planDetails, planSetReminders, STOP_AFTER } from './details';

/** Plans this phone's baby reminders again from what is logged. Called by refreshReminders, one at a time. */
export async function refreshBabyReminders(now = new Date()): Promise<void> {
  getDatabase();
  const { set } = useSettings.getState();
  const s = () => useSettings.getState();

  const hasBaby = (await listChildren()).length > 0;
  const medicines = await medicinesWithReminder(s().medicineReminders);
  await replaceReminders('baby-set', hasBaby ? planSetReminders(s().feedReminderMin ? await lastFeedTimes() : [], medicines, s().feedReminderMin, now) : []);
  const keep = Object.fromEntries(medicines.filter((m) => !m.again && Date.parse(m.at) + m.hours * 3_600_000 > now.getTime()).map((m) => [m.id, m.hours]));
  if (Object.keys(keep).length !== Object.keys(s().medicineReminders).length) await set('medicineReminders', keep);

  // The note planned last time has come: don't ask about those entries again.
  const plan = s().detailPlan;
  if (plan && Date.parse(plan.at) <= now.getTime()) {
    await markAsked(plan.ids);
    await set('detailPlan', null);
    if (s().detailNotes) {
      await set('detailSent', [...s().detailSent.slice(-5), plan.at]);
      await set('detailIgnored', s().detailIgnored + 1);
      if (s().detailIgnored >= STOP_AFTER) await set('detailNotes', false);
    }
  }
  const options = { delayMin: s().detailDelayMin, quietFrom: s().quietFrom, quietTo: s().quietTo };
  const on = hasBaby && s().detailNotes === true;
  const next = on ? planDetails(await listWaiting(now), s().detailSent.map((t) => new Date(t)), options, now) : null;
  await replaceReminders('baby-details', next ? [next] : []);
  const stored = next ? { at: next.at.toISOString(), ids: next.ids } : null;
  if (JSON.stringify(stored) !== JSON.stringify(s().detailPlan)) await set('detailPlan', stored);
  // From 0.16.0 every visit gets "How did the visit go?" instead (src/features/notify), once the parent chose.
  await replaceReminders('baby-visit', on && s().notifyChoice == null ? planAfterVisits(await listAppointments(), options, now) : []);
}

/** A note was opened, or details were added without one: they are welcome, so they may go on. */
export async function detailsWelcome(): Promise<void> {
  const { detailIgnored, detailNotes, set } = useSettings.getState();
  if (!detailIgnored) return;
  if (detailIgnored >= STOP_AFTER && detailNotes === false) await set('detailNotes', true);
  await set('detailIgnored', 0);
}
