import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, HelpTip, useTour } from '@/components/coachmarks/Coachmarks';
import { Button, Card, EmptyState, Heatmap, Hero, ListRow, Screen, Section, Text } from '@/components/ui';
import { BabyHome } from '@/features/baby/BabyHome';
import { useHousehold } from '@/features/household/repo';
import { openKickSession } from '@/features/kicks/actions';
import { QuickLogRow, SafetyNote, SessionRow } from '@/features/kicks/components';
import { SAFETY_LINE } from '@/features/kicks/labels';
import { useKickOverview } from '@/features/kicks/repo';
import { activeDurationMs, weekTrends } from '@/features/kicks/stats';
import { MyDayCard } from '@/features/me/MyDayCard';
import { dayOf, formatStopwatch, formatTime, today } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Pregnancy until the birth, then Baby. */
export default function PregnancyOrBaby() {
  const { data } = useHousehold();
  if (!data) return null;
  return data.children.length ? <BabyHome babies={data.children} /> : <PregnancyHome />;
}

function PregnancyHome() {
  const { c } = useTheme();
  const { data } = useKickOverview();
  const day = today();
  const active = data?.active ?? null;
  const now = useNow(1000, !!active && !active.paused_at);

  const times = data?.weekTimes ?? [];
  const trends = weekTrends(times, day);
  const todayTimes = times.filter((t) => dayOf(t) === day);
  const lastToday = todayTimes[todayTimes.length - 1];
  const sessions = data?.sessions ?? [];
  const quickLogs = data?.quickLogs ?? [];
  const sessionsThisWeek = sessions.filter((s) => trends.heatmap.days.includes(dayOf(s.started_at))).length;

  useTour('pregnancy', [
    {
      target: 'kicks.start',
      icon: 'footsteps',
      title: 'Count baby’s movements',
      body: 'Start a session when you have a quiet moment, then tap the big button every time you feel a kick, roll or flutter.',
    },
    {
      target: 'kicks.log',
      icon: 'add-circle',
      title: 'Felt one just now?',
      body: 'Log a single movement any time, or add a whole session afterwards. A rough number and time are fine.',
    },
    {
      target: 'pregnancy.me',
      icon: 'heart',
      title: 'You count too',
      body: 'Note your mood, weight, activity, sleep or water if you like. Only you see it, unless you choose to share.',
    },
    {
      target: 'kicks.trends',
      icon: 'grid',
      title: 'When is baby most active?',
      body: 'The grid shows the last 7 days by time of day. Darker squares mean more movements were logged then.',
    },
    {
      target: 'kicks.safety',
      icon: 'call',
      title: 'Trust your instincts',
      body: 'This app only records what you tap. It doesn’t judge whether movements are normal. If something feels different, call your doctor.',
    },
  ]);

  return (
    <Screen
      header={
        <Hero compact>
          <View style={[styles.heroIcon, { backgroundColor: c.heroChip }]}>
            <Ionicons name="heart" size={26} color={c.onHero} />
          </View>
          <Text variant="title" tone="onHero">
            Pregnancy
          </Text>
          <Text variant="bodyStrong" tone="onHero" style={styles.dim}>
            {todayTimes.length
              ? `${todayTimes.length} movement${todayTimes.length === 1 ? '' : 's'} today · last at ${formatTime(lastToday)}`
              : 'No movements logged today yet'}
          </Text>
        </Hero>
      }
    >
      <CoachTarget id="kicks.start" style={styles.overlap}>
        {active ? (
          <Card tone="primary" style={styles.activeCard} onPress={() => void openKickSession()} accessibilityLabel="Resume the running session">
            <View style={[styles.pulse, { backgroundColor: c.primary }]}>
              <Ionicons name={active.paused_at ? 'pause' : 'radio-button-on'} size={22} color={c.textOnPrimary} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{active.paused_at ? 'Session paused' : 'Session running'}</Text>
              <Text variant="small" tone="muted">
                Started {formatTime(active.started_at)} · {formatStopwatch(activeDurationMs(active, now))}
              </Text>
            </View>
            <Text variant="bodyStrong" tone="primary">
              Resume
            </Text>
          </Card>
        ) : (
          <Card style={styles.startCard}>
            <Text variant="heading">Ready when baby is</Text>
            <Text variant="small" tone="muted">
              Pick a quiet moment when you can focus on baby, then tap each time you feel a movement.
            </Text>
            <Button label="Start counting" icon="play" onPress={() => void openKickSession()} />
          </Card>
        )}
      </CoachTarget>

      <CoachTarget id="kicks.log" style={styles.log}>
        <Button
          label="Log one movement"
          icon="add-circle-outline"
          variant="secondary"
          onPress={() => router.push('/kick/log')}
        />
        <Button label="Add a past session" icon="time-outline" variant="ghost" size="md" onPress={() => router.push('/kick/past')} />
      </CoachTarget>

      <Section title="Your pregnancy">
        <ListRow icon="timer" iconTone="secondary" title="Contraction timer" subtitle="Time them, and see earlier ones" onPress={() => router.push('/care/contractions')} />
        <ListRow icon="stats-chart" iconTone="accent" title="Pregnancy trends" subtitle="Kicks, contractions and your weeks so far" onPress={() => router.push('/care/pregnancy-trends')} />
        <ListRow icon="mail" title="Letters to baby" subtitle="To read together one day" onPress={() => router.push('/care/letters')} />
        <ListRow icon="heart" iconTone="secondary" title="Names together" subtitle="Swipe until you both love one" onPress={() => router.push('/care/names')} />
      </Section>

      <CoachTarget id="pregnancy.me">
        <MyDayCard />
      </CoachTarget>

      <View style={styles.sectionHead}>
        <Text variant="heading" style={styles.flex}>
          Kicks, last 7 days
        </Text>
        <HelpTip
          id="kicks.heatmap"
          title="Reading the grid"
          body="Each row is a day and each column is a 3-hour slot (12a = midnight to 3 am, 9p = 9 pm to midnight). Darker squares mean more movements were logged. It shows what you recorded, not what is normal."
        />
      </View>
      <CoachTarget id="kicks.trends">
        <Card style={styles.trends}>
          <View style={styles.statRow}>
            <Stat value={`${trends.total}`} label="movements" />
            <Stat value={`${sessionsThisWeek}`} label="sessions" />
            <Stat value={`${trends.activeDays}/7`} label="days logged" />
          </View>
          <Heatmap data={trends.heatmap} />
          <View style={styles.summary}>
            <Ionicons name="sparkles" size={16} color={c.secondary} />
            <Text variant="small" style={styles.flex}>
              {trends.summary}
            </Text>
          </View>
        </Card>
      </CoachTarget>

      <View style={styles.sectionHead}>
        <Text variant="heading" style={styles.flex}>
          Recent sessions
        </Text>
        {sessions.length || quickLogs.length ? (
          <Button label="See all" variant="ghost" size="md" onPress={() => router.push('/kick/history')} />
        ) : null}
      </View>
      {sessions.length ? (
        sessions.slice(0, 3).map((s) => <SessionRow key={s.id} s={s} />)
      ) : (
        <EmptyState icon="footsteps-outline" title="No sessions yet" body="Your finished counting sessions will appear here." />
      )}

      {quickLogs.length ? (
        <>
          <Text variant="heading">Single movements</Text>
          {quickLogs.slice(0, 3).map((m) => (
            <QuickLogRow key={m.id} m={m} />
          ))}
        </>
      ) : null}

      <CoachTarget id="kicks.safety">
        <SafetyNote text={SAFETY_LINE} />
      </CoachTarget>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="heading" align="center">
        {value}
      </Text>
      <Text variant="small" tone="muted" align="center">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  dim: { opacity: 0.92 },
  overlap: { marginTop: -space.xxl - space.md },
  startCard: { gap: space.md },
  log: { gap: space.sm },
  activeCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pulse: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: -space.sm },
  trends: { gap: space.lg },
  statRow: { flexDirection: 'row' },
  stat: { flex: 1, gap: 2 },
  summary: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
});
