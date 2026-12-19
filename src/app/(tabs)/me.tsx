import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { Hero, ListRow, Screen, Section, Text } from '@/components/ui';
import { tapStop, tapTimer } from '@/features/baby/actions';
import { sameTimer, useBabyDay } from '@/features/baby/repo';
import { openPackList } from '@/features/checklists/open';
import { stageOf, useHousehold, type Child } from '@/features/household/repo';
import { JourneyCard } from '@/features/journey/JourneyCard';
import { MyDayCard } from '@/features/me/MyDayCard';
import { roleLabel } from '@/features/people/roles';
import { useSettings } from '@/features/settings/store';
import { space } from '@/theme/tokens';

/**
 * A place for the parent: Mom, Dad or Parent after the birth. While the pregnancy view is hidden it is called
 * Journal, and nothing on it mentions a pregnancy or a baby.
 */
export default function Me() {
  const { data } = useHousehold();
  const role = useSettings((s) => s.role);
  const myName = useSettings((s) => s.myName);
  const stage = stageOf(data);
  const parent = stage === 'parent';

  useTour(
    'me',
    [
      {
        target: 'me.day',
        icon: 'heart',
        title: 'This part is about you',
        body: 'Mood, weight, activity, sleep and water, if you like to note them. Only you see them, unless you choose to share with your partner.',
      },
    ],
    parent
  );

  if (!data) return <Screen>{null}</Screen>;

  const recovery = (
    <ListRow key="recovery" icon="home" iconTone="accent" title="Home after birth" subtitle="A list for the first weeks" onPress={() => void openPackList('recovery')} />
  );
  const paperwork = (
    <ListRow key="paperwork" icon="document-text" title="Paperwork" subtitle="Birth certificate, insurance and more" onPress={() => void openPackList('paperwork')} />
  );
  const pumping = data.children.length ? <Pumping key="pumping" baby={data.children[0]} /> : null;

  return (
    <Screen
      header={
        <Hero compact>
          <Text variant="title" tone="onHero">
            {parent ? roleLabel(role, false) : 'Journal'}
          </Text>
          <Text variant="bodyStrong" tone="onHero">
            {myName ? `How are you, ${myName}?` : 'How are you, really?'}
          </Text>
        </Hero>
      }
    >
      <CoachTarget id="me.day" style={styles.overlap}>
        <MyDayCard />
      </CoachTarget>

      {parent ? <JourneyCard babies={data.children} /> : null}

      <Section title="For you">
        <ListRow icon="heart-circle" title="Mood journal" subtitle="Your words stay on this phone, only for you" onPress={() => router.push('/care/journal')} />
        {/* The role only decides what comes first: both parents can open everything. */}
        {parent ? (role === 'dad' ? [paperwork, recovery, pumping] : [pumping, recovery, paperwork]) : null}
        {parent ? (
          <ListRow icon="mail" iconTone="accent" title="Letters to baby" subtitle="To read together one day" onPress={() => router.push('/care/letters')} />
        ) : null}
        <ListRow icon="call" iconTone="secondary" title="Help numbers" subtitle="Someone to talk to, day or night" onPress={() => router.push('/care/help')} />
      </Section>

      {parent && data.pregnancy ? (
        <Section title="Pregnancy memories">
          <ListRow icon="stats-chart" iconTone="secondary" title="Your pregnancy in pictures" subtitle="Weeks, kicks and contractions" onPress={() => router.push('/care/pregnancy-trends')} />
          <ListRow icon="footsteps" title="Kick history" onPress={() => router.push('/kick/history')} />
          <ListRow icon="timer" iconTone="accent" title="Contraction history" onPress={() => router.push('/care/contractions')} />
          <ListRow icon="heart" title="Names together" onPress={() => router.push('/care/names')} />
        </Section>
      ) : null}
    </Screen>
  );
}

/** Pumping is logged with baby's feeds, but it's the parent who does it. */
function Pumping({ baby }: { baby: Child }) {
  const { data } = useBabyDay(baby.id);
  const timer = { kind: 'feed', method: 'pump' } as const;
  const on = data?.running.find((x) => sameTimer(x, timer));
  return (
    <ListRow
      icon={on ? 'stop-circle' : 'hourglass'}
      iconTone="secondary"
      title={on ? 'Stop pumping' : 'Pumping'}
      subtitle={on ? 'The timer is running' : 'Tap to start the timer'}
      onPress={() => void (on ? tapStop(on) : tapTimer(baby.id, timer))}
    />
  );
}

const styles = StyleSheet.create({ overlap: { marginTop: -space.xxl - space.md } });
