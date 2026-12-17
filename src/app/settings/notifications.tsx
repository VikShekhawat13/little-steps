import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, ListRow, Screen, Text, TimeField } from '@/components/ui';
import { track } from '@/features/analytics/usage';
import { useHousehold } from '@/features/household/repo';
import { GROUPS, type GroupId } from '@/features/notify/kinds';
import { askForNotifications } from '@/features/reminders/ask';
import { refreshReminders } from '@/features/reminders/reminders';
import { useSettings, type SettingsValues } from '@/features/settings/store';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';

/** Partner and family circle come by push, so only with an account and sync. */
const SHOWN: GroupId[] = ['visits', 'baby', 'diary', 'partner', 'circle', 'app'];
const NEEDS_SYNC: GroupId[] = ['partner', 'circle'];
const ICON = { visits: 'calendar', baby: 'heart', diary: 'book', partner: 'people', circle: 'flower', app: 'phone-portrait' } as const;

const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Every notification, by group. Everything here belongs to this phone only. */
export default function NotificationSettings() {
  const s = useSettings();
  const household = useHousehold().data;
  const pregnancy = household?.pregnancy;
  const children = household?.children ?? [];
  const syncOn = useSync((x) => x.status === 'on');
  const on = s.remindersEnabled;

  /** Any change here is a choice: the new reminders start, as set. */
  const save = async <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) => {
    await s.set(key, value);
    if (s.notifyChoice == null) await s.set('notifyChoice', 'custom');
    await refreshReminders();
  };

  const master = async (v: boolean) => {
    if (v && !(await askForNotifications())) return;
    await s.set('remindersEnabled', v);
    if (v && s.notifyChoice == null) await s.set('notifyChoice', 'suggested');
    track('setting_changed', { setting: 'reminders', on: v });
    await refreshReminders();
  };

  const group = (id: GroupId, v: boolean) => save('notifyOff', v ? s.notifyOff.filter((g) => g !== id) : [...s.notifyOff, id]);
  const groupOn = (id: GroupId) => !s.notifyOff.includes(id);

  return (
    <Screen noTopInset>
      <Card style={styles.list}>
        <ListRow
          icon="notifications"
          title="Reminders"
          subtitle="Visits, vaccines, the diary and more"
          toggle={{ value: on, onChange: (v) => void master(v) }}
        />
      </Card>

      {on ? (
        <>
          <Card style={styles.list}>
            {GROUPS.filter((g) => SHOWN.includes(g.id) && (syncOn || !NEEDS_SYNC.includes(g.id))).map((g) => (
              <ListRow key={g.id} icon={ICON[g.id]} title={g.name} subtitle={g.about} toggle={{ value: groupOn(g.id), onChange: (v) => void group(g.id, v) }} />
            ))}
          </Card>

          {groupOn('diary') ? (
            <Card style={styles.card}>
              <ListRow
                icon="moon"
                title="Night diary"
                subtitle={s.diaryPaused && s.diaryAt == null ? 'Taking a break after a few quiet evenings. Turn it on again any time' : 'A line for your private mood journal'}
                toggle={{
                  value: s.diaryAt != null,
                  onChange: (v) => {
                    void s.set('diaryPaused', false);
                    void save('diaryAt', v ? 20 * 60 + 30 : null);
                  },
                }}
              />
              {s.diaryAt != null ? (
                <View style={styles.inner}>
                  <TimeField label="At" value={toTime(s.diaryAt)} onChange={(t) => void save('diaryAt', toMinutes(t))} />
                </View>
              ) : null}

              {pregnancy?.status === 'active' ? (
                <>
                  <ListRow
                    icon="footsteps"
                    title="Kick count"
                    subtitle="Every day from week 28, if your doctor asked you to count"
                    toggle={{ value: s.kickAt != null, onChange: (v) => void save('kickAt', v ? 19 * 60 : null) }}
                  />
                  {s.kickAt != null ? (
                    <View style={styles.inner}>
                      <TimeField label="At" value={toTime(s.kickAt)} onChange={(t) => void save('kickAt', toMinutes(t))} />
                    </View>
                  ) : null}
                </>
              ) : null}

              <ListRow
                icon="mail"
                title="A letter to your little one"
                subtitle="On the 1st of each month"
                toggle={{ value: s.letterMonthly, onChange: (v) => void save('letterMonthly', v) }}
              />
              {children.length ? (
                <ListRow
                  icon="star"
                  title="Anything new this month?"
                  subtitle="On baby’s day of the month, for firsts"
                  toggle={{ value: s.firstsMonthly, onChange: (v) => void save('firstsMonthly', v) }}
                />
              ) : null}
            </Card>
          ) : null}

          {groupOn('app') && !syncOn ? (
            <Card style={styles.list}>
              <ListRow
                icon="download"
                title="Time for a copy"
                subtitle="Monthly, while backup is off: export your data to keep it safe"
                toggle={{ value: s.backupMonthly, onChange: (v) => void save('backupMonthly', v) }}
              />
            </Card>
          ) : null}

          {children.length ? (
            <Card style={styles.list}>
              <ListRow icon="heart" title="Baby reminders" subtitle="Feeds, kind notes to add details, quiet hours" onPress={() => router.push('/care/baby-reminders')} />
            </Card>
          ) : null}
        </>
      ) : null}

      <Text variant="small" tone="muted" align="center">
        Buttons on a notification save without opening the app. With app lock on they are left out, and a tap opens the app. Gentle reminders come at most three a
        day and never in quiet hours. The lock screen never shows a name or what you logged.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.xs, gap: space.sm },
  list: { padding: space.xs },
  inner: { paddingHorizontal: space.md, paddingBottom: space.sm },
});
