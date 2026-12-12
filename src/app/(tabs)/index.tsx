import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { CrayonScene } from '@/components/looks/CrayonScene';
import { JungleScene } from '@/components/looks/JungleScene';
import { Trail } from '@/components/looks/Trail';
import { Button, Card, Hero, ProgressRing, Screen, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { addPack } from '@/features/checklists/repo';
import { pregnancyProgress } from '@/features/household/pregnancy';
import { useHousehold } from '@/features/household/repo';
import { openKickSession } from '@/features/kicks/actions';
import { useKicksToday } from '@/features/kicks/repo';
import { Agenda, SCHEDULE_HREF } from '@/features/today/Agenda';
import { formatAge, formatDate, greeting, today } from '@/lib/dates';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type IconName = keyof typeof Ionicons.glyphMap;

type Action = { icon: IconName; label: string; status: string; run: () => void };

async function openHospitalBag() {
  // Adding a list that is already there changes nothing, so this also just opens it.
  router.push({ pathname: '/care/list', params: { id: await addPack('hospital_bag') } });
}

export default function Today() {
  const { c, look } = useTheme();
  const playful = look !== 'classic';
  const { data } = useHousehold();
  const encrypted = useBoot((s) => s.encrypted);
  const kicks = useKicksToday().data;

  const children = data?.children ?? [];
  const hasBaby = children.length > 0;

  const quickActions: Action[] = hasBaby
    ? [
        { icon: 'happy', label: 'Log for baby', status: 'FEED, NAPPY, SLEEP', run: () => router.navigate('/kicks') },
        { icon: 'calendar', label: 'Add a visit', status: 'WITH REMINDER', run: () => router.push('/care/visit-edit') },
        { icon: 'medkit', label: 'Baby’s vaccines', status: 'SEE DATES', run: () => router.navigate(SCHEDULE_HREF) },
        { icon: 'checkbox', label: 'Our lists', status: 'OPEN', run: () => router.navigate('/lists') },
      ]
    : [
        {
          icon: 'footsteps',
          label: 'Count kicks',
          status: kicks?.active ? 'RUNNING · RESUME' : 'TAP TO START',
          run: () => void openKickSession(),
        },
        { icon: 'timer', label: 'Time contractions', status: 'OPEN TIMER', run: () => router.push('/care/contractions') },
        { icon: 'medkit', label: 'Add a visit', status: 'WITH REMINDER', run: () => router.push('/care/visit-edit') },
        { icon: 'bag-handle', label: 'Hospital bag', status: 'OPEN LIST', run: () => void openHospitalBag() },
      ];

  useTour(
    'today',
    [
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
        body: 'Count kicks, time contractions, add a visit or open the hospital bag list, all with one tap.',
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
    ],
    data?.pregnancy != null && !hasBaby,
  );

  useTour(
    'today-baby',
    [
      {
        icon: 'heart',
        title: 'Welcome to baby mode',
        body: 'The Kicks tab is now the Baby tab, for feeds, nappies, sleep and medicine. Everything from the pregnancy is still here.',
      },
      {
        target: 'today.actions',
        icon: 'medkit',
        title: 'Baby’s vaccines',
        body: 'Add the National (UIP) or Recommended (IAP) list once. The dates follow from baby’s birthday.',
      },
    ],
    hasBaby,
  );

  const pregnancy = data?.pregnancy;
  const nickname = data?.household?.nickname ?? '';
  const progress = pregnancy ? pregnancyProgress(pregnancy.due_date, today()) : null;
  // After the birth the countdown is over.
  const p = hasBaby ? null : progress;
  const weeks = hasBaby ? 40 : p?.weeks;
  const pastDue = p != null && p.daysToGo < 0;

  return (
    <Screen
      header={
        <Hero
          scene={
            weeks != null && look === 'jungle' ? (
              <JungleScene key={weeks} weeks={weeks} />
            ) : weeks != null && look === 'crayon' ? (
              <CrayonScene weeks={weeks} />
            ) : undefined
          }
        >
          <Text variant="bodyStrong" tone="onHero" style={styles.dim}>
            {greeting()}
            {nickname ? `, ${nickname}` : ''} 👋
          </Text>
          <Text variant="display" tone="onHero">
            {hasBaby ? children.map((x) => x.nickname).join(' & ') : p ? (pastDue ? 'Any day now!' : `Week ${p.weeks}`) : ' '}
          </Text>
          {hasBaby ? (
            <Text variant="bodyStrong" tone="onHero" style={styles.dim}>
              {formatAge(children[0].birth_date)}
            </Text>
          ) : null}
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
          <Card
            style={styles.progressCard}
            onPress={() => router.push('/settings/family')}
            accessibilityLabel="Pregnancy progress. Tap to edit due date."
          >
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
          return (
            <Card key={a.label} style={[styles.action, playful && { backgroundColor: bg }]} accessibilityLabel={a.label} onPress={a.run}>
              <View style={[styles.actionIcon, playful ? styles.actionIconBare : { backgroundColor: bg }]}>
                <Ionicons name={a.icon} size={playful ? 32 : 24} color={fg} />
              </View>
              <Text variant="bodyStrong" style={ink}>
                {a.label}
              </Text>
              <Text variant="label" tone="primary" style={ink}>
                {a.status}
              </Text>
            </Card>
          );
        })}
      </CoachTarget>

      {!hasBaby && p && p.weeks >= 34 ? (
        <Card tone="primary" style={styles.row} onPress={() => router.push('/care/baby')} accessibilityLabel="Baby is here. Switch to baby mode">
          <Text variant="title">👶</Text>
          <View style={styles.flex}>
            <Text variant="bodyStrong">Is baby here?</Text>
            <Text variant="small">Tap when the big day has come, and the app switches to baby mode.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
        </Card>
      ) : null}

      <Agenda hasBaby={hasBaby} />

      <Card style={styles.row} onPress={() => router.push('/care/journal')} accessibilityLabel="Mood journal">
        <Ionicons name="heart-circle" size={30} color={c.primary} />
        <View style={styles.flex}>
          <Text variant="bodyStrong">How are you, really?</Text>
          <Text variant="small" tone="muted">
            A private line or two in your mood journal
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
      </Card>

      <CoachTarget id="today.privacy">
        <Card tone="accent" style={styles.privacy} onPress={() => router.push('/settings/privacy')} accessibilityLabel="Privacy details">
          <Ionicons name={encrypted ? 'shield-checkmark' : 'warning'} size={22} color={encrypted ? c.accent : c.warning} />
          <Text variant="small" style={styles.flex}>
            {encrypted ? 'Private and encrypted on this phone. No ads, no tracking.' : 'Development mode: data on this phone is not encrypted.'}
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
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  flex: { flex: 1 },
});
