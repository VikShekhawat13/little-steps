import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BarChart, Button, Card, ChipGroup, EmptyState, LineChart, Screen, Segmented, Text } from '@/components/ui';
import { moodOf } from '@/features/journal/repo';
import { activityOf, ME_KINDS, meKind, valueText, type MeKind, type ShareKind } from '@/features/me/kinds';
import { useMyEntries, usePartnerEntries } from '@/features/me/repo';
import { bars, lastDays, moodCounts, moodDays, periodStart, type Entry, type Period } from '@/features/me/stats';
import { usePeople } from '@/features/people/repo';
import { roleLabel } from '@/features/people/roles';
import { PlanHint } from '@/features/plan/PlanHint';
import { usePlan } from '@/features/plan/store';
import { stageOf, useHousehold } from '@/features/household/repo';
import { daysBetween, formatDate, dayOf, parseISODate, today } from '@/lib/dates';
import { space } from '@/theme/tokens';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'all', label: '6 months' },
];

/** Mood, weight, activity, sleep and water over time: this parent's own, or what the other one shared. */
export default function MyTrends() {
  const day = today();
  const plan = usePlan();
  const { partner } = usePeople();
  const expecting = stageOf(useHousehold().data) !== 'parent';
  const [who, setWho] = useState<'me' | 'partner'>('me');
  const [kind, setKind] = useState<ShareKind>('mood');
  const [period, setPeriod] = useState<Period>('week');
  const from = periodStart(day, 'all');
  const mine = useMyEntries(from).data;
  const theirs = usePartnerEntries(from).data;
  if (!mine || !theirs) return <Screen noTopInset>{null}</Screen>;

  const showTheirs = who === 'partner' && theirs.length > 0;
  const kinds = showTheirs ? ME_KINDS.filter((k) => theirs.some((e) => e.kind === k.value)) : ME_KINDS;
  const shown = kinds.some((k) => k.value === kind) ? kind : kinds[0].value;
  const start = periodStart(day, period);
  const entries = (showTheirs ? theirs : mine).filter((e) => e.kind === shown && dayOf(e.at) >= start);
  const open = plan.open || period === 'week';

  return (
    <Screen noTopInset>
      {theirs.length ? (
        <Segmented
          accessibilityLabel="Whose"
          value={who}
          onChange={setWho}
          options={[
            { value: 'me', label: 'You' },
            { value: 'partner', label: partner ? roleLabel(partner.role, expecting) : 'Your partner' },
          ]}
        />
      ) : null}
      <ChipGroup label="Show" options={kinds.map((k) => ({ value: k.value, label: k.label }))} value={shown} onChange={(k) => k && setKind(k)} />
      <Segmented accessibilityLabel="Period" value={period} onChange={setPeriod} options={PERIODS} />

      {!open ? (
        <PlanHint reason="trends" title="See more than this week" body="The Family plan shows your months too. This week is always free, and so is every single entry." />
      ) : !entries.length ? (
        <>
          <EmptyState icon={meKind(shown).icon} title={`No ${meKind(shown).label.toLowerCase()} in this time`} body="What gets noted shows up here." />
          {showTheirs ? null : (
            <Button
              label={shown === 'mood' ? 'Open the mood journal' : `Add ${shown === 'activity' ? 'an activity' : shown === 'weight' ? 'a weight' : shown}`}
              icon="add"
              variant="secondary"
              onPress={() => (shown === 'mood' ? router.push('/care/journal') : router.push({ pathname: '/care/me-log', params: { kind: shown } }))}
            />
          )}
        </>
      ) : shown === 'mood' ? (
        <Moods entries={entries} period={period} day={day} />
      ) : shown === 'weight' ? (
        <Weight entries={entries} />
      ) : (
        <Amounts kind={shown} entries={entries} period={period} day={day} />
      )}
      {expecting || showTheirs ? null : (
        <Button label="Journey so far, pregnancy included" icon="trail-sign" variant="ghost" onPress={() => router.push('/care/journey')} />
      )}
      <Text variant="small" tone="muted" align="center">
        This shows what was noted, nothing more. Days differ, and so do people.
      </Text>
    </Screen>
  );
}

function Moods({ entries, period, day }: { entries: Entry[]; period: Period; day: string }) {
  const days = moodDays(entries, lastDays(day, period === 'week' ? 7 : period === 'month' ? 28 : daysBetween(periodStart(day, 'all'), day) + 1));
  const counts = moodCounts(days);
  return (
    <>
      {period === 'all' ? null : (
        <Card style={styles.card}>
          <Text variant="heading">Day by day</Text>
          <View style={styles.days}>
            {days.map((d) => (
              <View key={d.day} style={styles.day} accessible accessibilityLabel={`${formatDate(d.day, { year: false })}: ${moodOf(d.mood)?.label ?? 'nothing noted'}`}>
                <Text variant="heading" align="center">
                  {moodOf(d.mood)?.emoji ?? '·'}
                </Text>
                <Text variant="small" tone="muted" align="center">
                  {period === 'week' ? parseISODate(d.day).toLocaleDateString('en-IN', { weekday: 'short' }) : parseISODate(d.day).getDate()}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      )}
      <Card style={styles.card}>
        <Text variant="heading">What came up</Text>
        {counts.map((m) => (
          <Text key={m.mood}>
            {moodOf(m.mood)?.emoji} <Text variant="bodyStrong">{moodOf(m.mood)?.label}</Text>: {m.days} {m.days === 1 ? 'day' : 'days'}
          </Text>
        ))}
        <Button label="Someone to talk to" icon="call" variant="ghost" size="md" onPress={() => router.push('/care/help')} />
      </Card>
    </>
  );
}

function Weight({ entries }: { entries: Entry[] }) {
  const series = entries.filter((e) => e.value != null).reverse();
  const [first, last] = [series[0], series[series.length - 1]];
  return (
    <Card style={styles.card}>
      <Text variant="title">{valueText('weight', last.value!)}</Text>
      <Text variant="small" tone="muted">
        Last noted, {formatDate(dayOf(last.at))}
      </Text>
      {series.length > 1 ? (
        <>
          <LineChart
            points={series.map((e) => ({ x: Date.parse(e.at), y: e.value! }))}
            label={`Weight from ${valueText('weight', first.value!)} to ${valueText('weight', last.value!)}, ${series.length} entries`}
          />
          <View style={styles.ends}>
            <Text variant="small" tone="muted">
              {formatDate(dayOf(first.at), { year: false })} · {valueText('weight', first.value!)}
            </Text>
            <Text variant="small" tone="muted">
              {formatDate(dayOf(last.at), { year: false })}
            </Text>
          </View>
        </>
      ) : null}
    </Card>
  );
}

const inUnit = (kind: MeKind, v: number) => (kind === 'sleep' ? Math.round((v / 60) * 10) / 10 : Math.round(v * 10) / 10);
const UNIT = { activity: 'Minutes', sleep: 'Hours', water: 'Glasses' } as const;

function Amounts({ kind, entries, period, day }: { kind: 'activity' | 'sleep' | 'water'; entries: Entry[]; period: Period; day: string }) {
  const types = new Map<string, number>();
  if (kind === 'activity') for (const e of entries) types.set(activityOf(e.detail).value, (types.get(activityOf(e.detail).value) ?? 0) + (e.value ?? 0));
  return (
    <>
      <Card style={styles.card}>
        <Text variant="heading">{period === 'week' ? 'Last 7 days' : period === 'month' ? 'Last 4 weeks' : 'Last 6 months'}</Text>
        <BarChart
          label={`${meKind(kind).label}, ${UNIT[kind].toLowerCase()} a day`}
          bars={bars(kind, entries, day, period).map((b) => ({ key: b.key, name: b.name, value: b.value, text: b.value == null ? '' : String(inUnit(kind, b.value)) }))}
        />
        <Text variant="small" tone="muted">
          {UNIT[kind]} a day{period === 'week' ? '' : ', on average over the days with a note'}. A dash means nothing was noted.
        </Text>
      </Card>
      {types.size ? (
        <Card style={styles.card}>
          <Text variant="heading">What you did</Text>
          {[...types].map(([t, min]) => (
            <Text key={t}>
              {activityOf(t).emoji} <Text variant="bodyStrong">{activityOf(t).label}</Text>: {valueText('activity', min)}
            </Text>
          ))}
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  days: { flexDirection: 'row', flexWrap: 'wrap' },
  day: { width: `${100 / 7}%`, paddingVertical: space.xs },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
