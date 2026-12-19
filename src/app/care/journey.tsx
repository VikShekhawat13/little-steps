import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BarChart, Button, Card, ChipGroup, EmptyState, LineChart, Screen, Segmented, Text } from '@/components/ui';
import { useHousehold } from '@/features/household/repo';
import { pregnancyProgress } from '@/features/household/pregnancy';
import { moodOf } from '@/features/journal/repo';
import { buildJourney, journeyBars, moodsOf, type Chapter, type Moment } from '@/features/journey/journey';
import { useJourney, type Journey } from '@/features/journey/repo';
import { ME_KINDS, meKind, minutesText, valueText, type ShareKind } from '@/features/me/kinds';
import { lookBackOpen } from '@/features/plan/plan';
import { PlanHint } from '@/features/plan/PlanHint';
import { usePlan } from '@/features/plan/store';
import { dayOf, daysBetween, formatAge, formatDate, formatDuration, parseISODate, today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Part = 'all' | 'expecting' | 'baby';
const SHOWN = 5;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const namesOf = (j: Journey) => j.babies.map((b) => b.nickname).join(' and ');

/** The whole way from the pregnancy to today, as one story. */
export default function JourneySoFar() {
  const { data: family } = useHousehold();
  if (!family) return <Screen noTopInset>{null}</Screen>;
  if (!family.children.length) {
    return (
      <Screen noTopInset>
        <EmptyState icon="trail-sign-outline" title="Your journey is still being written" body="Once baby is here, the whole way comes together on this page." />
      </Screen>
    );
  }
  return <Story key={family.children.map((b) => b.id + b.birth_date).join()} family={family.children} />;
}

function Story({ family }: { family: Parameters<typeof useJourney>[0] }) {
  const day = today();
  const { data: j } = useJourney(family, true);
  const planOpen = usePlan().open;
  const [part, setPart] = useState<Part>('all');
  if (!j) return <Screen noTopInset>{null}</Screen>;

  const open = lookBackOpen(planOpen, daysBetween(j.birth, day), 'trends');
  const chapters = buildJourney(j.data, j.dueDate, j.birth, day);
  const expecting = chapters.filter((x) => x.part === 'expecting');
  const withBaby = chapters.filter((x) => x.part === 'baby');
  const age = formatAge(j.birth, day);
  return (
    <Screen noTopInset>
      <Card tone="primary" style={styles.card}>
        <Text variant="title">{j.dueDate ? `${plural(pregnancyProgress(j.dueDate, j.birth).weeks, 'week')} of waiting` : `Hello, ${namesOf(j)}`}</Text>
        <Text>{age === 'Born today' ? `And today, ${namesOf(j)} is here.` : `${j.dueDate ? 'And now ' : ''}${age} with ${namesOf(j)}.`} Here is the whole way, in your own notes.</Text>
      </Card>

      <OverTime j={j} open={open} day={day} />

      {expecting.length ? (
        <Segmented<Part>
          accessibilityLabel="Part of the journey"
          value={part}
          onChange={setPart}
          options={[
            { value: 'all', label: 'Everything' },
            { value: 'expecting', label: 'Expecting' },
            { value: 'baby', label: 'With baby' },
          ]}
        />
      ) : null}

      <View>
        {part === 'baby' ? null : expecting.map((x) => <ChapterCard key={x.key} x={x} open={open} />)}
        <Birth j={j} />
        {part === 'expecting' ? null : withBaby.map((x) => <ChapterCard key={x.key} x={x} open={open} last={x.current} />)}
      </View>

      <Text variant="small" tone="muted" align="center">
        Put together on this phone from what was noted. Your own mood and numbers are only yours: your partner’s page shows theirs.
      </Text>
    </Screen>
  );
}

/** One of the parent's own numbers, in one line from the pregnancy to today. */
function OverTime({ j, open, day }: { j: Journey; open: boolean; day: string }) {
  const kinds = ME_KINDS.filter((k) => j.data.mine.some((e) => e.kind === k.value));
  const [picked, setPicked] = useState<ShareKind | null>(null);
  if (!kinds.length) {
    return <EmptyState icon="heart-outline" title="Your own line" body="Note your mood, sleep or anything else on your tab, and it runs through your whole journey here." />;
  }
  if (!open) {
    return <PlanHint reason="trends" title="See yourself along the whole way" body="The Family plan draws your mood, sleep and more from the pregnancy to today, and adds up every chapter. All your moments below are free." />;
  }
  const kind = kinds.find((k) => k.value === picked)?.value ?? kinds[0].value;
  const entries = j.data.mine.filter((e) => e.kind === kind);
  return (
    <Card style={styles.card}>
      <Text variant="heading">You, all along</Text>
      {kinds.length > 1 ? <ChipGroup compact options={kinds.map((k) => ({ value: k.value, label: k.label }))} value={kind} onChange={(k) => k && setPicked(k)} /> : null}
      {kind === 'mood' ? (
        <>
          {j.dueDate ? <Moods title="While expecting" moods={moodsOf(entries.filter((e) => dayOf(e.at) < j.birth))} /> : null}
          <Moods title={`Since ${namesOf(j)} arrived`} moods={moodsOf(entries.filter((e) => dayOf(e.at) >= j.birth))} />
        </>
      ) : kind === 'weight' ? (
        <WeightLine j={j} entries={entries} />
      ) : (
        <>
          <BarChart
            label={`${meKind(kind).label}, month by month`}
            bars={journeyBars(kind, entries, j.birth, day).map((b) => ({
              key: b.key,
              name: b.birth ? '👶' : b.name,
              value: b.value,
              text: b.value == null ? '' : String(kind === 'sleep' ? Math.round((b.value / 60) * 10) / 10 : Math.round(b.value)),
            }))}
          />
          <Text variant="small" tone="muted">
            {kind === 'sleep' ? 'Hours' : kind === 'water' ? 'Glasses' : 'Minutes'} a day, on average over the days with a note. 👶 is when {namesOf(j)} arrived. A dash means nothing was noted.
          </Text>
        </>
      )}
    </Card>
  );
}

function Moods({ title, moods }: { title: string; moods: { mood: number; days: number }[] }) {
  return (
    <View style={styles.tight}>
      <Text variant="bodyStrong">{title}</Text>
      {moods.length ? (
        <View style={styles.faces}>
          {moods.map((m) => (
            <Text key={m.mood} accessibilityLabel={`${moodOf(m.mood)?.label}: ${plural(m.days, 'day')}`}>
              {moodOf(m.mood)?.emoji} {plural(m.days, 'day')}
            </Text>
          ))}
        </View>
      ) : (
        <Text tone="muted">Nothing noted</Text>
      )}
    </View>
  );
}

function WeightLine({ j, entries }: { j: Journey; entries: Journey['data']['mine'] }) {
  const series = entries.filter((e) => e.value != null).sort((a, b) => a.at.localeCompare(b.at));
  const [first, last] = [series[0], series[series.length - 1]];
  const born = parseISODate(j.birth).getTime();
  const across = Date.parse(first.at) < born && Date.parse(last.at) > born;
  return (
    <>
      {series.length > 1 ? (
        <LineChart
          points={series.map((e) => ({ x: Date.parse(e.at), y: e.value! }))}
          mark={across ? born : undefined}
          label={`Weight from ${valueText('weight', first.value!)} to ${valueText('weight', last.value!)}, ${series.length} entries`}
        />
      ) : null}
      <View style={styles.ends}>
        <Text variant="small" tone="muted">
          {formatDate(dayOf(first.at))} · {valueText('weight', first.value!)}
        </Text>
        {series.length > 1 ? (
          <Text variant="small" tone="muted">
            {formatDate(dayOf(last.at))} · {valueText('weight', last.value!)}
          </Text>
        ) : null}
      </View>
      {across ? (
        <Text variant="small" tone="muted">
          The dashed line is when {namesOf(j)} arrived. Only what you noted, nothing about what it should be.
        </Text>
      ) : null}
    </>
  );
}

/** What was added up in this chapter, one line each. */
function sums(x: Chapter): { icon: string; text: string }[] {
  const m = x.mine;
  return [
    x.kicks ? { icon: '👣', text: `${plural(x.kicks, 'kick')} noted` } : null,
    x.contractions ? { icon: '⏱️', text: `${plural(x.contractions, 'contraction')} timed` } : null,
    x.feeds ? { icon: '🍼', text: `${plural(x.feeds, 'feed')} logged` } : null,
    x.nappies ? { icon: '💧', text: `${plural(x.nappies, 'nappy', 'nappies')} logged` } : null,
    x.sleepMs ? { icon: '😴', text: `${formatDuration(x.sleepMs)} of baby’s sleep logged` } : null,
    m.sleep ? { icon: '🌙', text: `You slept ${minutesText(Math.round(m.sleep.average))} a day, on the ${plural(m.sleep.days, 'day')} you noted it` } : null,
    m.activity ? { icon: '🚶', text: `You were active for ${minutesText(m.activity.total)} over ${plural(m.activity.days, 'day')}` } : null,
    m.water ? { icon: '🥛', text: `${valueText('water', Math.round(m.water.average))} of water a day, on the ${plural(m.water.days, 'day')} you noted it` } : null,
    m.weight
      ? { icon: '⚖️', text: m.weight.entries > 1 ? `Your weight: ${valueText('weight', m.weight.first)} → ${valueText('weight', m.weight.last)}` : `Your weight: ${valueText('weight', m.weight.last)}` }
      : null,
  ].filter((s) => s !== null);
}

function ChapterCard({ x, open, last }: { x: Chapter; open: boolean; last?: boolean }) {
  const { c } = useTheme();
  const [all, setAll] = useState(false);
  const lines = open ? sums(x) : [];
  const moments = all ? x.moments : x.moments.slice(0, SHOWN);
  return (
    <Rail last={last}>
      <Card style={styles.card}>
        <View>
          <Text variant="heading" accessibilityRole="header">
            {x.title}
          </Text>
          <Text variant="small" tone="muted">
            {formatDate(x.from, { year: false })} – {x.current ? 'today' : formatDate(x.to)}
          </Text>
        </View>
        {lines.map((l) => (
          <View key={l.icon} style={styles.line}>
            <Text>{l.icon}</Text>
            <Text style={styles.flex}>{l.text}</Text>
          </View>
        ))}
        {open && x.mine.moods.length ? <Moods title="How you felt" moods={x.mine.moods} /> : null}
        {moments.length && (lines.length || x.mine.moods.length) && open ? <View style={[styles.divider, { backgroundColor: c.border }]} /> : null}
        {moments.map((m) => (
          <MomentRow key={`${m.kind}-${m.id}`} m={m} />
        ))}
        {x.moments.length > SHOWN ? (
          <Button label={all ? 'Show fewer' : `Show all ${x.moments.length} moments`} variant="ghost" size="md" onPress={() => setAll(!all)} />
        ) : null}
        {x.empty ? (
          <Text tone="muted">{x.current ? 'This chapter is just beginning.' : 'Nothing written down, and that is fine. You were busy living it.'}</Text>
        ) : !open && !x.moments.length ? (
          <Text tone="muted">No single moments in this time.</Text>
        ) : null}
      </Card>
    </Rail>
  );
}

const placeOf = (m: Moment): Href =>
  m.kind === 'visit'
    ? { pathname: '/care/visit', params: { id: m.ref } }
    : m.kind === 'first'
      ? { pathname: '/care/first-edit', params: { id: m.ref } }
      : m.kind === 'growth'
        ? { pathname: '/care/growth', params: { child: m.ref } }
        : m.kind === 'letter'
          ? '/care/letters'
          : m.kind === 'kick'
            ? '/kick/history'
            : '/care/contractions';

function MomentRow({ m }: { m: Moment }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptic.tap();
        router.push(placeOf(m));
      }}
      style={({ pressed }) => [styles.moment, pressed && styles.pressed]}
    >
      <Text variant="heading">{m.emoji}</Text>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{m.title}</Text>
        <Text variant="small" tone="muted">
          {formatDate(m.day, { weekday: true, year: false })}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Pressable>
  );
}

function Birth({ j }: { j: Journey }) {
  return (
    <Rail heart>
      <Card tone="accent" style={styles.birth}>
        <Text variant="title">👶</Text>
        <View style={styles.flex}>
          {j.babies.map((b) => (
            <View key={b.id}>
              <Text variant="heading">{b.nickname} arrived</Text>
              <Text>{formatDate(b.birth_date, { weekday: true })}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Rail>
  );
}

/** The line that runs through the whole story. It stops at today. */
function Rail({ children, heart, last }: { children: React.ReactNode; heart?: boolean; last?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={styles.rail}>
      <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.stem, { backgroundColor: c.border }, last && styles.stemEnd]} />
        <View style={[styles.dot, { backgroundColor: c.bg }]}>
          <Ionicons name={heart ? 'heart' : 'ellipse'} size={heart ? 22 : 14} color={heart ? c.accent : c.primary} />
        </View>
      </View>
      <View style={styles.beside}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  tight: { gap: space.xs },
  faces: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.xs },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  line: { flexDirection: 'row', gap: space.sm },
  divider: { height: 1 },
  moment: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  pressed: { opacity: 0.7 },
  birth: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rail: { flexDirection: 'row', gap: space.sm },
  track: { width: 24, alignItems: 'center' },
  stem: { position: 'absolute', top: 0, bottom: 0, width: 3, borderRadius: 2 },
  stemEnd: { bottom: undefined, height: space.xl + space.md },
  dot: { marginTop: space.lg, width: 24, height: 28, alignItems: 'center', justifyContent: 'center' },
  beside: { flex: 1, paddingBottom: space.lg },
  flex: { flex: 1 },
});
