import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { Card, ChipGroup, ListRow, Screen, Text } from '@/components/ui';
import { askForNotifications } from '@/features/reminders/ask';
import { STOP_AFTER } from '@/features/reminders/details';
import { refreshReminders } from '@/features/reminders/reminders';
import { useSettings, type SettingsValues } from '@/features/settings/store';
import { formatHour } from '@/lib/dates';
import { exactTimesAllowed, requestExactTimes } from '@/lib/notifications';
import { space } from '@/theme/tokens';

const FEED = [120, 150, 180, 210, 240].map((m) => ({ value: String(m), label: `${m / 60} h` }));
const DELAY = [
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '90', label: '1.5 h' },
  { value: '180', label: '3 h' },
];
const hours = (list: number[]) => list.map((h) => ({ value: String(h), label: formatHour(h) }));
const QUIET_FROM = hours([20, 21, 22, 23]);
const QUIET_TO = hours([6, 7, 8, 9, 10]);

/** Reminders about the baby. Everything here belongs to this phone only. */
export default function BabyReminders() {
  const s = useSettings();
  const [exact, setExact] = useState(true);
  useEffect(() => {
    const check = () => void exactTimesAllowed().then(setExact, () => undefined);
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => sub.remove();
  }, []);

  const save = async <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) => {
    await s.set(key, value);
    await refreshReminders();
  };
  const feed = async (v: string | null) => {
    if (v && !(await askForNotifications())) return;
    await save('feedReminderMin', v ? Number(v) : null);
  };
  const notes = async (on: boolean) => {
    if (on && !(await askForNotifications())) return;
    await s.set('detailIgnored', 0);
    await save('detailNotes', on);
  };

  return (
    <Screen noTopInset>
      <Card style={styles.card}>
        <Text variant="heading">🍼 After a feed</Text>
        <ChipGroup
          label="Remind me this long after the last feed began (tap again to turn off)"
          options={FEED}
          value={s.feedReminderMin ? String(s.feedReminderMin) : null}
          onChange={(v) => void feed(v)}
          compact
        />
        <Text variant="small" tone="muted">
          You choose the time. It also comes at night, and starts again with every feed you log. Pumping and water don’t count.
        </Text>
      </Card>

      <Card style={styles.card}>
        <Text variant="heading">💊 Medicine</Text>
        <Text variant="small" tone="muted">
          Set it on the medicine itself: log it and choose “Remind me again”. The reminder goes away when the same medicine is logged again.
        </Text>
      </Card>

      {exact ? null : (
        <Card style={styles.list}>
          <ListRow
            icon="alarm"
            iconTone="accent"
            title="Come at the exact minute"
            subtitle="Without this, your phone may hold a reminder back for up to an hour. Opens the phone’s settings"
            onPress={() => void requestExactTimes().then(setExact, () => undefined)}
          />
        </Card>
      )}

      <Card style={styles.notes}>
        <ListRow
          icon="heart"
          title="Kind notes to add details"
          subtitle={s.detailNotes === false && s.detailIgnored >= STOP_AFTER ? 'Taking a break. Turn them on again any time' : 'At most two a day, each entry once'}
          toggle={{ value: s.detailNotes === true, onChange: (v) => void notes(v) }}
        />
        <View style={styles.inner}>
          {s.detailNotes ? (
            <>
              <ChipGroup label="How long after logging" options={DELAY} value={String(s.detailDelayMin)} onChange={(v) => v && void save('detailDelayMin', Number(v))} compact />
              <ChipGroup label="Quiet from" options={QUIET_FROM} value={String(s.quietFrom)} onChange={(v) => v && void save('quietFrom', Number(v))} compact />
              <ChipGroup label="Quiet until" options={QUIET_TO} value={String(s.quietTo)} onChange={(v) => v && void save('quietTo', Number(v))} compact />
            </>
          ) : null}
          <Text variant="small" tone="muted">
            Your entries are complete without details. These notes only offer.
          </Text>
        </View>
      </Card>

      <Text variant="small" tone="muted" align="center">
        Only for this phone. The lock screen never shows your baby’s name or what you logged.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  list: { padding: space.xs },
  notes: { padding: space.xs, paddingBottom: space.lg },
  inner: { gap: space.md, paddingHorizontal: space.md },
});
