import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, showToast, Text } from '@/components/ui';
import { useQuery } from '@/db/useQuery';
import { listAppointments } from '@/features/appointments/repo';
import { medicinesWithReminder } from '@/features/baby/repo';
import { listBlessings, unseen } from '@/features/circle/blessings';
import { getCircleSetting, loadCircle } from '@/features/circle/repo';
import { useLetters } from '@/features/letters/repo';
import { nameLists } from '@/features/names/names';
import { listNames } from '@/features/names/repo';
import { given } from '@/features/notify/handle';
import { familyNudge, trialEndedPopup } from '@/features/plan/compare';
import { calmAfterBirth } from '@/features/plan/plan';
import { usePlan } from '@/features/plan/store';
import { askForNotifications } from '@/features/reminders/ask';
import { refreshReminders } from '@/features/reminders/reminders';
import { listScheduleItems } from '@/features/schedules/repo';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { useAboutOpen } from './AboutCard';
import { attention, markDone, type AttentionItem } from './attention';

const SHOWN = 3;
const DAY = 86_400_000;

/** Relatives waiting to join. Asks the server, so only now and then, and only with a circle. */
function useRequests(householdId: string | null): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!householdId) return;
    let live = true;
    void (async () => {
      if (!(await getCircleSetting(householdId))) return;
      const { requests } = await loadCircle(householdId);
      if (live) setN(requests.length);
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [householdId]);
  return n;
}

/** "Needs you" on Today: what's due, and what's new from your partner and family. Hidden when there's nothing. */
export function NeedsYou() {
  const { c } = useTheme();
  const s = useSettings();
  const householdId = useSync((x) => (x.status === 'on' ? x.householdId : null));
  const plan = usePlan();
  const aboutOpen = useAboutOpen();
  const [now, setNow] = useState(() => new Date());
  const [all, setAll] = useState(false);

  const data = useQuery(['appointment', 'appointment_question', 'schedule_item', 'baby_log', 'baby_name', 'circle_item'], async () => {
    const [visits, schedule, medicines, names, blessings] = await Promise.all([
      listAppointments(),
      listScheduleItems(),
      medicinesWithReminder(useSettings.getState().medicineReminders),
      listNames(),
      householdId ? listBlessings(householdId) : Promise.resolve([]),
    ]);
    const over = new Set(schedule.subjects.filter((x) => x.over).map((x) => x.id));
    const youngest = schedule.subjects.filter((x) => x.subject === 'child').map((x) => x.anchor).sort().pop() ?? null;
    return { visits, due: schedule.items.filter((i) => !over.has(i.subject_id)), medicines, names, blessings, youngest };
  }, [householdId, s.medicineReminders]).data;
  const letters = useLetters().data ?? [];
  const requests = useRequests(householdId);

  // Today changes at midnight, and "due" with it.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Remember the trial's end; when it has passed, open the comparison once (not in the calm weeks after a birth).
  const calm = calmAfterBirth(data?.youngest, now.getTime());
  useEffect(() => {
    if (!data) return;
    if (plan.source === 'trial' && plan.until && plan.until !== s.trialSeenUntil) void s.set('trialSeenUntil', plan.until);
    const show = trialEndedPopup({
      limited: plan.limited,
      family: plan.family,
      calm,
      trialUntil: s.trialSeenUntil,
      shownFor: s.trialEndShownFor,
      now: now.getTime(),
    });
    if (show) {
      void s.set('trialEndShownFor', s.trialSeenUntil);
      router.push({ pathname: '/plans', params: { reason: 'trial-ended' } });
    }
  }, [data, plan.source, plan.until, plan.limited, plan.family, calm, s, now]);

  if (!data) return null;
  const me = s.personId ?? '';
  const youngest = data.youngest;
  // The question about the new reminders waits a day on a new phone, and for "About you".
  const firstUsed = s.firstUsedAt ? Date.parse(s.firstUsedAt) : now.getTime();
  const chooseReady = !aboutOpen && now.getTime() - firstUsed >= DAY;

  const items = attention({
    now,
    visits: data.visits,
    due: data.due,
    medicines: data.medicines,
    names: nameLists(data.names, me, now.getTime()).deck,
    love: unseen(data.blessings, s.blessingsSeenAt).length,
    partnerLetters: letters.filter((l) => l.shared && l.author !== me),
    requests,
    remindersEnabled: s.remindersEnabled,
    notifyChoice: chooseReady ? s.notifyChoice : (s.notifyChoice ?? 'custom'),
    diaryPaused: s.diaryPaused,
    trial: plan.source === 'trial' ? { daysLeft: plan.daysLeft, until: plan.until, calm: calmAfterBirth(youngest, now.getTime()) } : null,
    familyNudge: familyNudge({ limited: plan.limited, family: plan.family, calm, firstUsedAt: s.firstUsedAt, now: now.getTime() }),
    done: s.attentionDone,
  });
  if (!items.length) return null;

  const done = async (item: AttentionItem) => {
    haptic.tap();
    if (item.key === 'love') {
      const newest = unseen(data.blessings, s.blessingsSeenAt)[0];
      if (newest) await s.set('blessingsSeenAt', newest.at);
      return;
    }
    // Not now for the new reminders: the ones tied to visits and vaccines start, the night diary doesn't.
    if (item.key === 'choose') {
      await s.set('diaryAt', null);
      await s.set('notifyChoice', 'custom');
      await refreshReminders();
    }
    await s.set('attentionDone', markDone(s.attentionDone, item.key));
  };

  const act = async (item: AttentionItem) => {
    haptic.tap();
    const a = item.action;
    if (a.kind === 'open') {
      if (item.key === 'love') await done(item);
      router.push(a.url as Href);
    } else if (a.kind === 'given') {
      await given(a.logId);
      showToast('Saved', 'checkmark');
      await refreshReminders();
    } else if (a.kind === 'suggested') {
      if (!(await askForNotifications())) return;
      await s.set('remindersEnabled', true);
      await s.set('notifyChoice', 'suggested');
      await refreshReminders();
      showToast('Reminders are on', 'notifications');
    } else {
      await s.set('diaryPaused', false);
      await s.set('diaryAt', 20 * 60 + 30);
      await refreshReminders();
      showToast('The night diary is back', 'moon');
    }
  };

  const shown = all ? items : items.slice(0, SHOWN);
  return (
    <Card tone="primary" style={styles.card}>
      <Text variant="heading">Needs you</Text>
      {shown.map((item) => (
        <View key={item.key} style={[styles.item, { borderTopColor: c.border }]}>
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
              <Ionicons name={item.icon} size={18} color={c.primary} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{item.title}</Text>
              <Text variant="small" tone="muted">
                {item.body}
              </Text>
            </View>
          </View>
          <View style={styles.row}>
            <Button label={item.action.label} size="md" style={styles.flex} onPress={() => void act(item)} />
            {item.also ? (
              <Button label={item.also.label} variant="ghost" size="md" onPress={() => router.push(item.also!.url as Href)} />
            ) : null}
            <Button label="Done" variant="ghost" size="md" onPress={() => void done(item)} />
          </View>
        </View>
      ))}
      {items.length > SHOWN ? (
        <Text variant="small" tone="primary" accessibilityRole="button" onPress={() => setAll(!all)} style={styles.more}>
          {all ? 'Show fewer' : `See all ${items.length}`}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  item: { gap: space.sm, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  more: { alignSelf: 'center', paddingVertical: space.xs },
});
