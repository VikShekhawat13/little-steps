import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BarChart, Button, Card, ChipGroup, EmptyState, Heatmap, LineChart, ListRow, Screen, Segmented, Text } from '@/components/ui';
import { useFirsts } from '@/features/baby/firsts';
import { formatMeasure, MEASURES, useGrowth } from '@/features/baby/growth';
import { firstEmoji, groupOf } from '@/features/baby/labels';
import { useLogsBetween } from '@/features/baby/repo';
import { activityTotals, isFeed, isNight, periodStats, weekNumber, weekRange } from '@/features/baby/stats';
import { gapNote, kindWords, lookAhead, metricOf, monthNumber, monthRange, nappiesPerWeek, weeklyTrend, type Metric, type Range } from '@/features/highlights/highlights';
import { useHousehold, type Child } from '@/features/household/repo';
import { buildHeatmap } from '@/features/observations/stats';
import { lookBackOpen } from '@/features/plan/plan';
import { PlanHint } from '@/features/plan/PlanHint';
import { usePlan } from '@/features/plan/store';
import { refreshReminders } from '@/features/reminders/reminders';
import { useSchedule } from '@/features/schedules/repo';
import { useSettings } from '@/features/settings/store';
import { addDays, daysBetween, formatDate, formatDuration, parseISODate, today } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Tab = 'week' | 'month' | 'trends';

/** Looking back on a week or a month, trends across weeks, and what is coming up. */
export default function Highlights() {
  const { child, week, view: asked } = useLocalSearchParams<{ child?: string; week?: string; view?: string }>();
  const { data: family } = useHousehold();
  const [picked, setPicked] = useState<string | null>(child ?? null);
  const [view, setView] = useState<Tab>(asked === 'trends' ? 'trends' : 'week');
  const baby = family?.children.find((x) => x.id === picked) ?? family?.children[0];
  if (!family || !baby) return <Screen noTopInset>{null}</Screen>;
  return (
    <Screen noTopInset>
      <Stack.Screen options={{ title: `Your time with ${baby.nickname}` }} />
      <Segmented<Tab>
        accessibilityLabel="Show"
        value={view}
        onChange={setView}
        options={[
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'trends', label: 'Trends' },
        ]}
      />
      {family.children.length > 1 ? (
        <ChipGroup label="Showing" compact options={family.children.map((b) => ({ value: b.id, label: b.nickname }))} value={baby.id} onChange={(v) => v && setPicked(v)} />
      ) : null}
      {view === 'trends' ? (
        <Trends key={baby.id} baby={baby} />
      ) : (
        <LookBack key={`${baby.id}-${view}`} baby={baby} unit={view} start={view === 'week' && Number(week) > 0 ? Number(week) : undefined} />
      )}
    </Screen>
  );
}

function LookBack({ baby, unit, start }: { baby: Child; unit: 'week' | 'month'; start?: number }) {
  const day = today();
  const current = unit === 'week' ? weekNumber(baby.birth_date, day) : monthNumber(baby.birth_date, day);
  const [n, setN] = useState(Math.min(start ?? current, current));
  const allowed = lookBackOpen(usePlan().open, daysBetween(baby.birth_date, day), unit, current - n);
  const range = unit === 'week' ? weekRange(baby.birth_date, n) : monthRange(baby.birth_date, n);
  return (
    <>
      <View style={styles.nav}>
        <Button label="Earlier" icon="chevron-back" variant="ghost" size="md" disabled={n <= 1} onPress={() => setN(n - 1)} />
        <View style={styles.flex}>
          <Text variant="heading" align="center">
            {unit === 'week' ? 'Week' : 'Month'} {n}
          </Text>
          <Text variant="small" tone="muted" align="center">
            {formatDate(range.from, { year: false })} – {formatDate(range.to, { year: false })}
            {range.to >= day ? ' · so far' : ''}
          </Text>
        </View>
        <Button label="Later" icon="chevron-forward" variant="ghost" size="md" disabled={n >= current} onPress={() => setN(n + 1)} />
      </View>
      {allowed ? (
        <Period baby={baby} range={range} unit={unit} isCurrent={n === current} />
      ) : (
        <PlanHint
          reason="trends"
          title={unit === 'week' ? 'Look back on every week' : 'See a whole month at once'}
          body="The Family plan opens all weeks and months. This week and last week are always free, and so is every single entry in Baby history."
        />
      )}
    </>
  );
}

function Period({ baby, range, unit, isCurrent }: { baby: Child; range: Range; unit: 'week' | 'month'; isCurrent: boolean }) {
  const { c } = useTheme();
  const now = useNow(60_000);
  const logs = useLogsBetween(baby.id, range.from, range.to).data;
  const firsts = useFirsts(baby.id).data;
  const growth = useGrowth(baby.id).data;
  if (!logs || !firsts || !growth) return null;

  const s = periodStats(logs, range.from, range.to, now);
  const within = (d: string) => d >= range.from && d <= range.to;
  const moments = firsts.filter((x) => within(x.happened_on)).reverse();
  const measured = growth.filter((g) => within(g.measured_on)).reverse();
  const sizes = MEASURES.flatMap((m) => {
    const all = measured.filter((g) => g[m.key] != null);
    if (!all.length) return [];
    const [a, b] = [all[0][m.key]!, all[all.length - 1][m.key]!];
    return [`${m.label}: ${all.length > 1 ? `${formatMeasure(a, m.key)} → ${formatMeasure(b, m.key)}` : formatMeasure(b, m.key)}`];
  });
  const gap = gapNote(s);
  const activities = activityTotals(logs, range.from, range.to);

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.stats}>
          <Stat value={`${s.feeds || '–'}`} label="feeds" />
          <Stat value={`${s.nappies || '–'}`} label="nappies" />
          <Stat value={s.sleepMs ? `${Math.round(s.sleepMs / 3_600_000)} h` : '–'} label="sleep logged" />
        </View>
        {s.longestSleep ? (
          <Line icon="moon">
            Longest sleep: {formatDuration(s.longestSleep.ms)}, {nightOrDay(s.longestSleep.at)}
          </Line>
        ) : null}
        {gap ? (
          <Text variant="small" tone="muted">
            {gap}
          </Text>
        ) : null}
      </Card>

      {activities.length ? (
        <Card style={styles.card}>
          <Text variant="heading">Time together</Text>
          {activities.map((a) => (
            <Text key={a.label}>
              {a.emoji} <Text variant="bodyStrong">{a.label}</Text>: {a.times} {a.times === 1 ? 'time' : 'times'}
              {a.ms ? `, ${formatDuration(a.ms)}` : ''}
            </Text>
          ))}
        </Card>
      ) : null}

      {moments.length ? (
        <Card tone="accent" style={styles.card}>
          <Text variant="heading">Firsts 💛</Text>
          {moments.map((m) => (
            <Text key={m.id}>
              {firstEmoji(m.template_ref)} <Text variant="bodyStrong">{m.title}</Text>, {formatDate(m.happened_on, { weekday: true, year: false })}
            </Text>
          ))}
        </Card>
      ) : null}

      {sizes.length ? (
        <Card style={styles.card}>
          <Text variant="heading">Measured</Text>
          {sizes.map((t) => (
            <Text key={t}>{t}</Text>
          ))}
        </Card>
      ) : null}

      <Card tone="primary" style={styles.kind}>
        <Ionicons name="heart" size={24} color={c.primary} />
        <Text variant="bodyStrong" style={styles.flex}>
          {kindWords(s, !isCurrent)}
        </Text>
      </Card>

      {isCurrent ? <Ahead baby={baby} /> : null}
      {unit === 'week' && isCurrent ? <WeeklyReminder /> : null}
      <Card style={styles.list}>
        <ListRow icon="star" iconTone="accent" title="Add a first" subtitle="It will show up in the week it happened" onPress={() => router.push({ pathname: '/care/firsts', params: { child: baby.id } })} />
      </Card>
    </>
  );
}

/** "Tuesday", "Tuesday night" or "early Wednesday". */
const nightOrDay = (at: string) => {
  const day = new Date(at).toLocaleDateString('en-IN', { weekday: 'long' });
  if (!isNight(at)) return day;
  return new Date(at).getHours() < 6 ? `early ${day}` : `${day} night`;
};

function Ahead({ baby }: { baby: Child }) {
  const { c } = useTheme();
  const now = useNow(60_000);
  const day = today();
  const logs = useLogsBetween(baby.id, addDays(day, -7), day).data;
  const schedule = useSchedule().data;
  if (!logs || !schedule) return null;
  const vaccineDates = schedule.items.filter((i) => i.subject_id === baby.id && i.kind === 'vaccine' && i.status === 'planned' && i.date).map((i) => i.date!);
  return (
    <Card tone="secondary" style={styles.card}>
      <Text variant="heading">Looking ahead</Text>
      {lookAhead({ birthDate: baby.birth_date, logs, vaccineDates, today: day, now }).map((t) => (
        <View key={t} style={styles.line}>
          <Ionicons name="arrow-forward" size={16} color={c.secondary} />
          <Text style={styles.flex}>{t}</Text>
        </View>
      ))}
    </Card>
  );
}

/** One optional note a week. It follows the main Reminders switch. */
function WeeklyReminder() {
  const { remindersEnabled, weeklyHighlights, set } = useSettings();
  return (
    <Card style={styles.list}>
      {remindersEnabled ? (
        <ListRow
          icon="notifications"
          title="Tell me when a week is ready"
          subtitle="One quiet note a week, at 7 pm"
          toggle={{
            value: weeklyHighlights,
            onChange: (v) => void set('weeklyHighlights', v).then(refreshReminders),
          }}
        />
      ) : (
        <ListRow icon="notifications-off" title="Want a note when a week is ready?" subtitle="Turn on notifications in your profile first" onPress={() => router.push('/settings/notifications')} />
      )}
    </Card>
  );
}

const METRICS: { value: Metric | 'growth'; label: string; emoji: string; unit: string }[] = [
  { value: 'feeds', label: 'Feeds', emoji: '🍼', unit: 'feeds' },
  { value: 'nappies', label: 'Nappies', emoji: '💧', unit: 'nappies' },
  { value: 'sleep', label: 'Sleep', emoji: '😴', unit: 'hours' },
  { value: 'play', label: 'Play', emoji: '🤸', unit: 'minutes' },
  { value: 'growth', label: 'Growth', emoji: '📏', unit: '' },
];
const WEEKS = 6;
const round = (v: number) => String(Math.round(v * 10) / 10);

function Trends({ baby }: { baby: Child }) {
  const [metric, setMetric] = useState<Metric | 'growth'>('feeds');
  return (
    <>
      <ChipGroup label="Show" options={METRICS} value={metric} onChange={(m) => m && setMetric(m)} />
      {metric === 'growth' ? <GrowthTrends baby={baby} /> : <LogTrends baby={baby} metric={metric} />}
    </>
  );
}

/** Weight, length and head size as plain lines through the parents' own numbers. */
function GrowthTrends({ baby }: { baby: Child }) {
  const { data } = useGrowth(baby.id);
  if (!data) return null;
  const open = () => router.push({ pathname: '/care/growth', params: { child: baby.id } });
  if (!data.length)
    return (
      <>
        <EmptyState icon="resize-outline" title="Nothing measured yet" body="Copy the numbers from a visit, and watch the lines grow." />
        <Button label="Add a measurement" icon="add" variant="secondary" onPress={open} />
      </>
    );
  return (
    <>
      {MEASURES.map((m) => {
        const series = data.filter((g) => g[m.key] != null).reverse();
        const last = series[series.length - 1];
        if (!last) return null;
        return (
          <Card key={m.key} style={styles.card}>
            <Text variant="heading">{m.label}</Text>
            <Text>
              {formatMeasure(last[m.key]!, m.key)}, {formatDate(last.measured_on, { year: false })}
            </Text>
            {series.length > 1 ? (
              <LineChart
                points={series.map((g) => ({ x: parseISODate(g.measured_on).getTime(), y: g[m.key]! }))}
                label={`${m.label} from ${formatMeasure(series[0][m.key]!, m.key)} to ${formatMeasure(last[m.key]!, m.key)}, ${series.length} measurements`}
              />
            ) : null}
          </Card>
        );
      })}
      <Button label="Open growth" icon="resize" variant="ghost" onPress={open} />
      <Text variant="small" tone="muted" align="center">
        These are your own numbers, as you typed them.
      </Text>
    </>
  );
}

function LogTrends({ baby, metric }: { baby: Child; metric: Metric }) {
  const now = useNow(60_000);
  const day = today();
  const allowed = lookBackOpen(usePlan().open, daysBetween(baby.birth_date, day), 'trends');
  const logs = useLogsBetween(baby.id, addDays(day, -7 * WEEKS), day).data;
  if (!logs) return null;

  const chosen = METRICS.find((m) => m.value === metric)!;
  const shown = logs.filter((x) =>
    metric === 'feeds' ? isFeed(x) : metric === 'play' ? x.kind === 'activity' && groupOf(x) === 'play' : x.kind === (metric === 'sleep' ? 'sleep' : 'nappy')
  );
  const week = periodStats(logs, addDays(day, -6), day, now).days;
  const perWeek = weeklyTrend(logs, baby.birth_date, day, metric, now, WEEKS);
  const times = buildHeatmap(shown.map((x) => x.at), day, 7, 3);
  const nappies = metric === 'nappies' ? nappiesPerWeek(logs, baby.birth_date, day, now) : null;

  if (!logs.length) return <EmptyState icon="stats-chart-outline" title="Trends need a few notes" body="Log feeds, nappies, sleep or play on the Baby tab, and the picture builds up here." />;

  return (
    <>
      <Card style={styles.card}>
        <Text variant="heading">Last 7 days</Text>
        <BarChart
          label={`${chosen.label} per day`}
          bars={week.map((d) => {
            const v = metricOf(d, metric);
            return {
              key: d.day,
              name: d.day === day ? 'Today' : parseISODate(d.day).toLocaleDateString('en-IN', { weekday: 'short' }),
              value: v > 0 ? v : null,
              text: round(v),
            };
          })}
        />
        <Text variant="small" tone="muted">
          {metric === 'sleep' ? 'Hours per day.' : metric === 'play' ? 'Minutes per day.' : 'Per day.'} Today isn’t over yet. A dash means nothing was logged.
        </Text>
      </Card>

      {allowed ? (
        <>
          <Card style={styles.card}>
            <Text variant="heading">Week by week</Text>
            <BarChart
              label={`Average ${chosen.unit} per day, by week`}
              bars={perWeek.map((p) => ({ key: `${p.week}`, name: `Wk ${p.week}`, value: p.value, text: p.value == null ? '' : round(p.value) }))}
            />
            <Text variant="small" tone="muted">
              Average {chosen.unit} per day, counting only days with {chosen.label.toLowerCase()} logged.
            </Text>
            {nappies ? <Line icon="cart">About {nappies} nappies next week at this pace.</Line> : null}
          </Card>

          <Card style={styles.card}>
            <Text variant="heading">Day and night</Text>
            <Heatmap data={times} unit={metric === 'sleep' ? 'sleeps started' : metric === 'play' ? 'playtimes' : metric} />
            <Text variant="small" tone="muted">
              {metric === 'sleep' ? 'When sleeps started' : `When ${metric === 'play' ? 'playtimes' : metric} were logged`} in the last 7 days. 12a is midnight, 9p is 9 pm. Darker means more.
            </Text>
          </Card>
        </>
      ) : (
        <PlanHint reason="trends" title="See how the weeks change" body="The Family plan compares your weeks and shows the pattern of day and night." />
      )}
      <Text variant="small" tone="muted" align="center">
        This shows what you logged. Babies differ, and so do days.
      </Text>
    </>
  );
}

function Line({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={styles.line}>
      <Ionicons name={icon} size={18} color={c.secondary} />
      <Text style={styles.flex}>{children}</Text>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.flex}>
      <Text variant="title" align="center">
        {value}
      </Text>
      <Text variant="small" tone="muted" align="center">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  stats: { flexDirection: 'row' },
  card: { gap: space.md },
  kind: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  list: { padding: space.xs },
  flex: { flex: 1 },
});
