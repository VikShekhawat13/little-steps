import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BarChart, Button, Card, ChipGroup, EmptyState, Heatmap, Screen, Text } from '@/components/ui';
import { SafetyNote } from '@/features/kicks/components';
import { useContractions } from '@/features/contractions/repo';
import { withTimes } from '@/features/contractions/stats';
import { pregnancyProgress } from '@/features/household/pregnancy';
import { useHousehold, type Pregnancy } from '@/features/household/repo';
import { SAFETY_LINE } from '@/features/kicks/labels';
import { useMovementTimes } from '@/features/kicks/repo';
import { weekTrends } from '@/features/kicks/stats';
import { dailyCounts } from '@/features/observations/stats';
import { PlanHint } from '@/features/plan/PlanHint';
import { usePlan } from '@/features/plan/store';
import { addDays, dayOf, daysBetween, formatDate, formatDuration, parseISODate, today } from '@/lib/dates';
import { space } from '@/theme/tokens';

type What = 'kicks' | 'contractions' | 'weeks';
const WHAT: { value: What; label: string; emoji: string }[] = [
  { value: 'kicks', label: 'Kicks', emoji: '👣' },
  { value: 'contractions', label: 'Contractions', emoji: '⏱️' },
  { value: 'weeks', label: 'Weeks so far', emoji: '🗓️' },
];
const PREGNANCY_DAYS = 280;

/** What was noted during the pregnancy, as pictures. After the birth it stays as a memory. */
export default function PregnancyTrends() {
  const { data } = useHousehold();
  const [what, setWhat] = useState<What>('kicks');
  if (!data) return <Screen noTopInset>{null}</Screen>;
  const born = data.children.map((b) => b.birth_date).sort()[0];
  return (
    <Screen noTopInset>
      <ChipGroup options={WHAT} value={what} onChange={(w) => w && setWhat(w)} />
      {what === 'kicks' ? (
        <Kicks pregnancy={data.pregnancy} until={born ?? today()} over={!!born} />
      ) : what === 'contractions' ? (
        <Contractions />
      ) : data.pregnancy ? (
        <Weeks pregnancy={data.pregnancy} until={born ?? today()} over={!!born} />
      ) : (
        <EmptyState icon="calendar-outline" title="No due date yet" body="Add one in your profile, and the weeks show here." />
      )}
    </Screen>
  );
}

const weekOf = (p: Pregnancy, day: string) => Math.max(0, Math.floor((PREGNANCY_DAYS - daysBetween(day, p.due_date)) / 7));

/** Movements in the last 7 days, and for each of the last six weeks of pregnancy. */
function Kicks({ pregnancy, until, over }: { pregnancy: Pregnancy | null; until: string; over: boolean }) {
  const open = usePlan().open;
  const times = useMovementTimes(addDays(until, -48)).data;
  if (!times) return null;
  const within = times.filter((t) => dayOf(t) <= until);
  if (!within.length) {
    return (
      <>
        <EmptyState icon="footsteps-outline" title="No kicks noted yet" body="Count a few, and the picture builds up here." />
        {over ? null : <Button label="Open the kick counter" icon="footsteps" variant="secondary" onPress={() => router.navigate('/kicks')} />}
      </>
    );
  }
  const trends = weekTrends(within, until);
  const perDay = dailyCounts(within, trends.heatmap.days);
  const weeks = new Map<number, number>();
  if (pregnancy) for (const t of within) weeks.set(weekOf(pregnancy, dayOf(t)), (weeks.get(weekOf(pregnancy, dayOf(t))) ?? 0) + 1);
  const last = pregnancy ? weekOf(pregnancy, until) : 0;
  return (
    <>
      <Card style={styles.card}>
        <Text variant="heading">{over ? 'The last 7 days' : 'Last 7 days'}</Text>
        <BarChart
          label="Movements noted per day"
          bars={trends.heatmap.days.map((d, i) => ({
            key: d,
            name: d === today() ? 'Today' : parseISODate(d).toLocaleDateString('en-IN', { weekday: 'short' }),
            value: perDay[i] || null,
            text: String(perDay[i]),
          }))}
        />
        <Heatmap data={trends.heatmap} />
        <Text variant="small" tone="muted">
          Movements you noted, by day and time of day. A dash means nothing was noted.
        </Text>
      </Card>
      {pregnancy && open ? (
        <Card style={styles.card}>
          <Text variant="heading">Week by week</Text>
          <BarChart
            label="Movements noted per week of pregnancy"
            bars={[5, 4, 3, 2, 1, 0].map((b) => last - b).filter((w) => w >= 0).map((w) => ({ key: `${w}`, name: `Wk ${w}`, value: weeks.get(w) ?? null, text: String(weeks.get(w) ?? 0) }))}
          />
          <Text variant="small" tone="muted">
            All movements you noted in each week. It mostly shows how often you counted, not how much baby moved.
          </Text>
        </Card>
      ) : pregnancy ? (
        <PlanHint reason="trends" title="See how the weeks change" body="The Family plan puts your last six weeks side by side." />
      ) : null}
      {over ? null : <SafetyNote text={SAFETY_LINE} />}
    </>
  );
}

function Contractions() {
  const { data } = useContractions();
  if (!data) return null;
  const done = withTimes(data).filter((x) => x.lastedMs != null);
  if (!done.length) return <EmptyState icon="timer-outline" title="No contractions timed" body="What you time with the contraction timer shows here." />;
  const days = [...new Set(done.map((x) => dayOf(x.started_at)))].slice(0, 7);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return (
    <>
      <Card style={styles.card}>
        <Text variant="heading">Days with contractions</Text>
        <BarChart
          label="Contractions timed per day"
          bars={[...days].reverse().map((d) => {
            const n = done.filter((x) => dayOf(x.started_at) === d).length;
            return { key: d, name: parseISODate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), value: n, text: String(n) };
          })}
        />
        {days.map((d) => {
          const of = done.filter((x) => dayOf(x.started_at) === d);
          const lasted = mean(of.map((x) => x.lastedMs!));
          const apart = mean(of.flatMap((x) => (x.sincePreviousMs == null ? [] : [x.sincePreviousMs])));
          return (
            <Text key={d}>
              <Text variant="bodyStrong">{formatDate(d, { weekday: true, year: false })}</Text>: {of.length} timed, about {Math.round(lasted! / 1000)} seconds long
              {apart ? `, ${formatDuration(apart)} apart` : ''}
            </Text>
          );
        })}
      </Card>
      <SafetyNote text="Averages of what you timed. They can’t tell you when to go: call your doctor or hospital whenever you are unsure." />
      <Button label="Open the timer" icon="timer" variant="ghost" onPress={() => router.push('/care/contractions')} />
    </>
  );
}

function Weeks({ pregnancy, until, over }: { pregnancy: Pregnancy; until: string; over: boolean }) {
  const p = pregnancyProgress(pregnancy.due_date, until);
  const weeks = Math.max(0, p.weeks);
  return (
    <Card style={styles.card}>
      <Text variant="heading">{over ? `Baby arrived in week ${weeks}` : `${weeks} weeks behind you`}</Text>
      <View style={styles.grid} accessible accessibilityLabel={over ? `${weeks} weeks` : `${weeks} of 40 weeks`}>
        {/* After the birth only the weeks there were: a baby who came early has no empty hearts. */}
        {Array.from({ length: over ? weeks : Math.max(40, weeks) }, (_, i) => (
          <Text key={i} variant="heading" align="center" style={[styles.week, i >= weeks && styles.ahead]}>
            {i < weeks ? '💗' : '🤍'}
          </Text>
        ))}
      </View>
      <Text variant="small" tone="muted">
        {over ? 'One heart for each week you were expecting.' : `One heart for each week. Due ${formatDate(pregnancy.due_date)}.`}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  week: { width: '10%', paddingVertical: 2 },
  ahead: { opacity: 0.45 },
});
