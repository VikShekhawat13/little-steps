import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { CrayonScene } from '@/components/looks/CrayonScene';
import { JungleScene } from '@/components/looks/JungleScene';
import { Trail } from '@/components/looks/Trail';
import { Button, Card, Hero, ProgressRing, Screen, showToast, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { pregnancyProgress } from '@/features/household/pregnancy';
import { useHousehold } from '@/features/household/repo';
import { openKickSession } from '@/features/kicks/actions';
import { useKicksToday } from '@/features/kicks/repo';
import { formatDate, formatTime, greeting, today } from '@/lib/dates';
import { isEnabled, type FeatureId } from '@/lib/features';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type IconName = keyof typeof Ionicons.glyphMap;

const quickActions: {
  icon: IconName;
  label: string;
  feature: FeatureId;
  run?: () => void;
}[] = [
  { icon: 'footsteps', label: 'Count kicks', feature: 'kicks', run: () => void openKickSession() },
  { icon: 'timer', label: 'Time contractions', feature: 'contractions' },
  { icon: 'medkit', label: 'Add a visit', feature: 'appointments' },
  { icon: 'bag-handle', label: 'Hospital bag', feature: 'checklists' },
];

export default function Today() {
  const { c, look } = useTheme();
  const playful = look !== 'classic';
  const { data } = useHousehold();
  const encrypted = useBoot((s) => s.encrypted);
  const kicks = useKicksToday().data;

  useTour('today', [
    {
      target: 'today.progress',
      icon: 'heart',
      title: 'Your pregnancy at a glance',
      body: playful
        ? 'The path is your 40 weeks. Tap a stop to see when you reach it. Tap anything in the picture above too.'
        : 'The ring fills up as the weeks go by. It shows how far along you are and how many days are left. Change the due date any time in More.',
    },
    {
      target: 'today.actions',
      icon: 'flash',
      title: 'Shortcuts for busy moments',
      body: 'Tap Count kicks to start counting straight away. The other shortcuts (contractions, visits, hospital bag) switch on in upcoming updates.',
    },
    {
      target: 'today.privacy',
      icon: 'lock-closed',
      title: 'Private by design',
      body: 'Everything stays encrypted on this phone. Tap the green privacy card at the bottom of this screen any time to see exactly what is stored.',
    },
    {
      icon: 'apps',
      title: 'Find your way around',
      body: 'Use the tabs at the bottom: Kicks, Calendar, Lists and More. Look for the “?” buttons when you want a quick explanation.',
    },
  ], data?.pregnancy != null);

  const pregnancy = data?.pregnancy;
  const nickname = data?.household?.nickname ?? '';
  const p = pregnancy ? pregnancyProgress(pregnancy.due_date, today()) : null;
  const pastDue = p != null && p.daysToGo < 0;

  return (
    <Screen
      header={
        <Hero
          scene={
            p && look === 'jungle' ? (
              <JungleScene key={p.weeks} weeks={p.weeks} />
            ) : p && look === 'crayon' ? (
              <CrayonScene weeks={p.weeks} />
            ) : undefined
          }
        >
          <Text variant="bodyStrong" tone="onHero" style={styles.dim}>
            {greeting()}
            {nickname ? `, ${nickname}` : ''} 👋
          </Text>
          <Text variant="display" tone="onHero">
            {p ? (pastDue ? 'Any day now!' : `Week ${p.weeks}`) : ' '}
          </Text>
          {p && !pastDue ? (
            <Text variant="bodyStrong" tone="onHero" style={styles.dim}>
              {p.days > 0 ? `and ${p.days} day${p.days > 1 ? 's' : ''} · ` : ''}Trimester {p.trimester}
            </Text>
          ) : null}
        </Hero>
      }
    >
      {p && pregnancy && playful ? (
        <CoachTarget id="today.progress" style={styles.overlap}>
          <Card style={styles.trailCard}>
            <View style={styles.trailHead}>
              <Text variant="heading" style={styles.flex}>
                {pastDue ? `${-p.daysToGo} day${p.daysToGo === -1 ? '' : 's'} past due` : `${p.daysToGo} day${p.daysToGo === 1 ? '' : 's'} to go`}
              </Text>
              <Button label="Edit date" variant="ghost" size="md" onPress={() => router.push('/settings/family')} />
            </View>
            <Trail dueDate={pregnancy.due_date} fraction={p.fraction} weeks={p.weeks} />
          </Card>
        </CoachTarget>
      ) : null}
      {p && pregnancy && !playful ? (
        <CoachTarget id="today.progress" style={styles.overlap}>
          <Card style={styles.progressCard} onPress={() => router.push('/settings/family')} accessibilityLabel="Pregnancy progress. Tap to edit due date.">
            <ProgressRing size={124} stroke={12} progress={p.fraction} trackColor={c.surfaceAlt} colors={[c.gradient[0], c.gradient[2]]}>
              <Text variant="title">{Math.round(p.fraction * 100)}%</Text>
              <Text variant="small" tone="muted">
                of the way
              </Text>
            </ProgressRing>
            <View style={styles.stats}>
              <Stat value={pastDue ? `${-p.daysToGo}` : `${p.daysToGo}`} label={pastDue ? 'days past due' : 'days to go'} />
              <Stat value={formatDate(pregnancy.due_date, { year: false })} label="due date" />
              {!pastDue ? <Stat value={formatDate(p.nextWeekStarts, { year: false })} label={`week ${p.weeks + 1} starts`} /> : null}
            </View>
          </Card>
        </CoachTarget>
      ) : null}

      <View style={styles.sectionHead}>
        <Text variant="heading">Quick actions</Text>
      </View>
      <CoachTarget id="today.actions" style={styles.grid}>
        {quickActions.map((a, i) => {
          const [bg, fg] = c.tiles[i];
          // The playful looks colour the whole tile; Classic only colours the icon.
          const ink = playful ? { color: fg } : null;
          const live = isEnabled(a.feature) && a.run;
          return (
            <Card
              key={a.label}
              style={[styles.action, playful && { backgroundColor: bg }]}
              accessibilityLabel={live ? a.label : `${a.label}, coming in a later update`}
              onPress={() => (live ? a.run?.() : showToast(`${a.label} arrives in a later update`, 'time'))}
            >
              <View style={[styles.actionIcon, playful ? styles.actionIconBare : { backgroundColor: bg }]}>
                <Ionicons name={a.icon} size={playful ? 32 : 24} color={fg} />
              </View>
              <Text variant="bodyStrong" style={ink}>
                {a.label}
              </Text>
              <Text variant="label" tone={live ? 'primary' : 'muted'} style={ink}>
                {live ? (a.feature === 'kicks' && kicks?.active ? 'RUNNING · RESUME' : 'TAP TO START') : 'SOON'}
              </Text>
            </Card>
          );
        })}
      </CoachTarget>

      <Text variant="heading">Today</Text>
      {kicks && (kicks.count > 0 || kicks.active) ? (
        <Card style={styles.empty} onPress={() => router.push('/kicks')} accessibilityLabel="Baby's movements today">
          <Ionicons name="footsteps" size={28} color={c.primary} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">
              {kicks.count} movement{kicks.count === 1 ? '' : 's'} logged today
            </Text>
            <Text variant="small" tone="muted">
              {kicks.active
                ? 'A counting session is running. Tap Count kicks to resume.'
                : kicks.lastAt
                  ? `Last one at ${formatTime(kicks.lastAt)}`
                  : ''}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
        </Card>
      ) : null}
      <Card style={styles.empty}>
        <Ionicons name="sunny" size={28} color={c.warning} />
        <View style={styles.flex}>
          <Text variant="bodyStrong">Nothing else planned yet</Text>
          <Text variant="small" tone="muted">
            Doctor visits, vaccines and checklist items will appear here once those features arrive.
          </Text>
        </View>
      </Card>

      <CoachTarget id="today.privacy">
        <Card tone="accent" style={styles.privacy} onPress={() => router.push('/settings/privacy')} accessibilityLabel="Privacy details">
          <Ionicons name={encrypted ? 'shield-checkmark' : 'warning'} size={22} color={encrypted ? c.accent : c.warning} />
          <Text variant="small" style={styles.flex}>
            {encrypted
              ? 'Private and encrypted on this phone. No ads, no tracking.'
              : 'Development mode: data on this phone is not encrypted.'}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
        </Card>
      </CoachTarget>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View>
      <Text variant="heading">{value}</Text>
      <Text variant="small" tone="muted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.92 },
  overlap: { marginTop: -space.xxl - space.md },
  progressCard: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  trailCard: { gap: space.xs },
  trailHead: { flexDirection: 'row', alignItems: 'center' },
  stats: { flex: 1, gap: space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: -space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  action: { width: '47.5%', gap: space.sm, padding: space.lg },
  actionIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  actionIconBare: { width: 36, height: 36, alignItems: 'flex-start' },
  empty: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  flex: { flex: 1 },
});
