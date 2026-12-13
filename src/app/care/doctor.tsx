import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Screen, Text } from '@/components/ui';
import { useOpenQuestions } from '@/features/appointments/repo';
import { describeNote } from '@/features/baby/components';
import { describeGrowth, useGrowth } from '@/features/baby/growth';
import { COLOR_OPTIONS, SIZE_OPTIONS, TEXTURE_OPTIONS } from '@/features/baby/labels';
import { useBabyNotes } from '@/features/baby/notes';
import { useLogsBetween } from '@/features/baby/repo';
import { activityTotals, periodStats, tally } from '@/features/baby/stats';
import { useHousehold, type Child } from '@/features/household/repo';
import { addDays, dayOf, formatAge, formatDate, formatDuration, formatTime, parseISODate, relativeDay, today } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const DAYS = 7;

/** The last week on one screen, to look at together with a doctor. Only what was logged. */
export default function ForTheDoctor() {
  const { child } = useLocalSearchParams<{ child?: string }>();
  const { data: family } = useHousehold();
  const baby = family?.children.find((x) => x.id === child) ?? family?.children[0];
  return baby ? <Summary baby={baby} /> : <Screen noTopInset>{null}</Screen>;
}

function Summary({ baby }: { baby: Child }) {
  const { c } = useTheme();
  const now = useNow(60_000);
  const to = today();
  const from = [addDays(to, 1 - DAYS), baby.birth_date].sort()[1];
  const logs = useLogsBetween(baby.id, from, to).data;
  const notes = useBabyNotes(baby.id, parseISODate(from).toISOString()).data;
  const growth = useGrowth(baby.id).data;
  const questions = useOpenQuestions().data ?? [];
  if (!logs || !notes || !growth) return <Screen noTopInset>{null}</Screen>;

  const stats = periodStats(logs, from, to, now);
  const nappies = logs.filter((x) => x.kind === 'nappy' && dayOf(x.at) >= from);
  const stool = [
    { label: 'Colour', found: tally(nappies.map((x) => COLOR_OPTIONS.find((o) => o.value === x.stool_color)?.label ?? null)) },
    { label: 'Texture', found: tally(nappies.map((x) => TEXTURE_OPTIONS.find((o) => o.value === x.stool_texture)?.label ?? null)) },
    { label: 'Amount', found: tally(nappies.map((x) => SIZE_OPTIONS.find((o) => o.value === x.stool_size)?.label ?? null)) },
  ].filter((s) => s.found.length);
  const medicines = tally(logs.filter((x) => x.kind === 'medicine' && dayOf(x.at) >= from).map((x) => [x.name, x.dose].filter(Boolean).join(', ')));
  const latest = growth[0];
  const activities = activityTotals(logs, from, to);
  const naps = stats.days.reduce((n, d) => n + d.naps, 0);

  return (
    <Screen noTopInset>
      <View>
        <Text variant="title">{baby.nickname}</Text>
        <Text tone="muted">
          {formatAge(baby.birth_date)} · {formatDate(from, { year: false })} to {formatDate(to, { year: false })}
        </Text>
      </View>

      <Card style={styles.card}>
        <Text variant="heading">Day by day</Text>
        <View style={styles.row}>
          {['', 'Feeds', 'Wet', 'Dirty', 'Sleep'].map((h, i) => (
            <Text key={h || 'day'} variant="label" tone="muted" align={i ? 'center' : undefined} style={i ? styles.cell : styles.day}>
              {h}
            </Text>
          ))}
        </View>
        {[...stats.days].reverse().map((d) => (
          <View
            key={d.day}
            style={[styles.row, styles.line, { borderTopColor: c.border }]}
            accessible
            accessibilityLabel={
              `${relativeDay(d.day)}: ` +
              ([d.feeds && `${d.feeds} feeds`, d.wet && `${d.wet} wet`, d.dirty && `${d.dirty} dirty`, d.sleepMs && `${formatDuration(d.sleepMs)} sleep`]
                .filter(Boolean)
                .join(', ') || 'nothing logged')
            }
          >
            <Text variant="small" style={styles.day}>
              {relativeDay(d.day)}
            </Text>
            {[d.feeds || '–', d.wet || '–', d.dirty || '–', d.sleepMs ? formatDuration(d.sleepMs) : '–'].map((v, i) => (
              <Text key={i} variant="bodyStrong" align="center" style={styles.cell}>
                {v}
              </Text>
            ))}
          </View>
        ))}
        <Text variant="small" tone="muted">
          Logged on {stats.daysLogged} of {stats.days.length} {stats.days.length === 1 ? 'day' : 'days'}. A dash means nothing was written down. A nappy that was both counts as wet and as dirty. Pumping and water are not counted as feeds.
        </Text>
        {stats.longestSleep ? (
          <Text>
            Longest sleep: {formatDuration(stats.longestSleep.ms)}
            {naps ? ` · ${naps} ${naps === 1 ? 'nap' : 'naps'} in all` : ''}
          </Text>
        ) : null}
      </Card>

      {stool.length ? (
        <Card style={styles.card}>
          <Text variant="heading">Dirty nappies</Text>
          {stool.map((s) => (
            <Text key={s.label}>
              <Text variant="bodyStrong">{s.label}: </Text>
              {s.found.map(([v, n]) => `${v} × ${n}`).join(', ')}
            </Text>
          ))}
        </Card>
      ) : null}

      {notes.length ? (
        <Card style={styles.card}>
          <Text variant="heading">Notes</Text>
          {notes.map((n) => (
            <View key={n.id}>
              <Text variant="bodyStrong">{describeNote(n)}</Text>
              <Text variant="small" tone="muted">
                {relativeDay(dayOf(n.at))}, {formatTime(n.at)}
                {n.note ? ` · ${n.note}` : ''}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {activities.length ? (
        <Card style={styles.card}>
          <Text variant="heading">Play and care</Text>
          {activities.map((a) => (
            <Text key={a.label}>
              {a.label}: {a.times} {a.times === 1 ? 'time' : 'times'}
              {a.ms ? `, ${formatDuration(a.ms)}` : ''}
            </Text>
          ))}
        </Card>
      ) : null}

      {medicines.length ? (
        <Card style={styles.card}>
          <Text variant="heading">Medicines</Text>
          {medicines.map(([name, n]) => (
            <Text key={name}>
              {name} × {n}
            </Text>
          ))}
        </Card>
      ) : null}

      {latest ? (
        <Card style={styles.card}>
          <Text variant="heading">Latest measurement</Text>
          <Text>{describeGrowth(latest)}</Text>
          <Text variant="small" tone="muted">
            {formatDate(latest.measured_on)}
          </Text>
        </Card>
      ) : null}

      {questions.length ? (
        <Card tone="primary" style={styles.card}>
          <Text variant="heading">Questions to ask</Text>
          {questions.map((q) => (
            <Text key={q.id}>• {q.text}</Text>
          ))}
        </Card>
      ) : null}

      <Text variant="small" tone="muted" align="center">
        This is your own record. You can show it at any visit.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  line: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  day: { flex: 1.5 },
  cell: { flex: 1 },
});
