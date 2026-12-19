import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { CrayonScene } from '@/components/looks/CrayonScene';
import { JungleScene } from '@/components/looks/JungleScene';
import { SkyScene } from '@/components/looks/SkyScene';
import { Trail } from '@/components/looks/Trail';
import { Button, Card, Hero, ProgressRing, Screen, Text } from '@/components/ui';
import { TrialCard } from '@/features/account/TrialCard';
import { pregnancyProgress } from '@/features/household/pregnancy';
import { stageOf, useHousehold, type Pregnancy } from '@/features/household/repo';
import { openKickSession } from '@/features/kicks/actions';
import { useKicksToday } from '@/features/kicks/repo';
import { useSettings } from '@/features/settings/store';
import { Agenda } from '@/features/today/Agenda';
import { BabyToday } from '@/features/today/BabyToday';
import { LettersCard, NamesCard, openHospitalBag, ReadyCard, WeekIdea } from '@/features/today/expecting';
import { JournalCard, PrivacyCard, QuickActions, type Action } from '@/features/today/parts';
import { QuietToday } from '@/features/today/QuietToday';
import { formatDate, greeting, today } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AboutCard } from '@/features/today/AboutCard';
import { NeedsYou } from '@/features/today/NeedsYou';
import { NudgeCard } from '@/features/today/NudgeCard';

/** What Today shows depends on where the family is: expecting, with a baby, or taking a break. */
export default function Today() {
  const { data } = useHousehold();
  const myName = useSettings((s) => s.myName);
  const stage = stageOf(data);
  if (!data || !stage) return <Screen>{null}</Screen>;
  // The greeting uses this parent's own name, kept on this phone. The family nickname is shared by both phones.
  const name = myName ?? '';
  if (stage === 'parent') return <BabyToday babies={data.children} name={name} />;
  if (stage === 'pregnant') return <PregnancyToday pregnancy={data.pregnancy!} name={name} />;
  return <QuietToday name={name} paused={stage === 'paused'} />;
}

function PregnancyToday({ pregnancy, name }: { pregnancy: Pregnancy; name: string }) {
  const { c, look } = useTheme();
  const playful = look !== 'classic';
  const kicks = useKicksToday().data;

  const role = useSettings((s) => s.role);

  const action = {
    kicks: {
      icon: 'footsteps',
      label: 'Count kicks',
      status: kicks?.active ? 'RUNNING · RESUME' : 'TAP TO START',
      run: () => void openKickSession(),
    },
    contractions: { icon: 'timer', label: 'Time contractions', status: 'OPEN TIMER', run: () => router.push('/care/contractions') },
    visit: { icon: 'medkit', label: 'Add a visit', status: 'WITH REMINDER', run: () => router.push('/care/visit-edit') },
    bag: { icon: 'bag-handle', label: 'Hospital bag', status: 'OPEN LIST', run: () => void openHospitalBag() },
    journal: { icon: 'heart-circle', label: 'My journal', status: 'JUST FOR YOU', run: () => router.push('/care/journal') },
    ready: { icon: 'rocket', label: 'Ready for the day', status: 'ALL IN ONE PLACE', run: () => router.push('/care/ready') },
  } satisfies Record<string, Action>;
  // The role only decides what comes first. Everything stays within reach for both parents.
  const quickActions: Action[] =
    role === 'dad'
      ? [action.ready, action.visit, action.bag, action.contractions]
      : role === 'mom'
        ? [action.kicks, action.contractions, action.visit, action.journal]
        : [action.kicks, action.contractions, action.visit, action.bag];

  useTour(
    'today',
    [
      {
        target: 'today.progress',
        icon: 'heart',
        title: 'Your pregnancy at a glance',
        body: playful
          ? 'The path is your 40 weeks. Tap a stop to see when you reach it. Tap anything in the picture above too.'
          : 'The ring fills up as the weeks go by. It shows how far along you are and how many days are left. Change the due date any time in your profile, the picture at the top left.',
      },
      {
        target: 'today.actions',
        icon: 'flash',
        title: 'Shortcuts for busy moments',
        body: 'The things you need most, one tap away. Tell the app who you are in your profile, and it puts yours first.',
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
        body: 'Use the tabs at the bottom, and the picture at the top left for your profile: family, themes, notifications and your data. Look for the “?” buttons when you want a quick explanation.',
      },
    ],
  );

  const p = pregnancyProgress(pregnancy.due_date, today());
  const pastDue = p.daysToGo < 0;

  return (
    <Screen
      header={
        <Hero
          scene={
            look === 'jungle' ? (
              <JungleScene key={p.weeks} weeks={p.weeks} />
            ) : look === 'crayon' ? (
              <CrayonScene weeks={p.weeks} />
            ) : look === 'sky' ? (
              <SkyScene weeks={p.weeks} baby={false} />
            ) : undefined
          }
        >
          <Text variant="bodyStrong" tone="onHero" style={styles.dim}>
            {greeting()}
            {name ? `, ${name}` : ''} 👋
          </Text>
          <Text variant="display" tone="onHero">
            {pastDue ? 'Any day now!' : `Week ${p.weeks}`}
          </Text>
          {!pastDue ? (
            <Text variant="bodyStrong" tone="onHero" style={styles.dim}>
              {p.days > 0 ? `and ${p.days} day${p.days > 1 ? 's' : ''} · ` : ''}Trimester {p.trimester}
            </Text>
          ) : null}
        </Hero>
      }
    >
      {playful ? (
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
      {!playful ? (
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

      <TrialCard />
      <AboutCard />
      <NeedsYou />
      <NudgeCard />
      <QuickActions actions={quickActions} />
      <WeekIdea week={p.weeks} />

      {p.weeks >= 34 ? (
        <Card tone="primary" style={styles.row} onPress={() => router.push('/care/baby')} accessibilityLabel="Baby is here. Switch to baby mode">
          <Text variant="title">👶</Text>
          <View style={styles.flex}>
            <Text variant="bodyStrong">Is baby here?</Text>
            <Text variant="small">Tap when the big day has come, and the app switches to baby mode.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
        </Card>
      ) : null}

      <Agenda hasBaby={false} />
      {role === 'dad' ? null : <ReadyCard />}
      <NamesCard />
      <LettersCard />
      {role === 'mom' ? null : <JournalCard />}
      <PrivacyCard />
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
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  flex: { flex: 1 },
});
