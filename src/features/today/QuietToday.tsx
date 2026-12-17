import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Button, Card, Hero, Screen, Text } from '@/components/ui';
import { TrialCard } from '@/features/account/TrialCard';
import { greeting } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { Agenda } from './Agenda';
import { JournalCard, PrivacyCard } from './parts';
import { AboutCard } from './AboutCard';
import { LoveCard } from '@/features/circle/LoveCard';
import { NudgeCard } from './NudgeCard';

/**
 * Today without any countdown: the family paused the pregnancy view, or has neither a due date nor a baby.
 * Deliberately says nothing about why.
 */
export function QuietToday({ name, paused }: { name: string; paused: boolean }) {
  return (
    <Screen
      header={
        <Hero compact>
          <Text variant="title" tone="onHero">
            {greeting()}
            {name ? `, ${name}` : ''}
          </Text>
        </Hero>
      }
    >
      {paused ? (
        <Card onPress={() => router.push('/care/help')} style={styles.card} accessibilityLabel="Someone to talk to. Open help numbers">
          <Text variant="bodyStrong">Here for you, at your pace</Text>
          <Text variant="small" tone="muted">
            Weeks, countdowns and week notes are hidden. Nothing was deleted. If you would like to talk to someone, tap here for help numbers.
          </Text>
        </Card>
      ) : (
        <Card style={styles.card}>
          <Text variant="bodyStrong">Where would you like to start?</Text>
          <Text variant="small" tone="muted">
            Add a due date, or your baby if they are already here.
          </Text>
          <Button label="Add a due date" icon="calendar" onPress={() => router.push('/settings/family')} />
          <Button label="Our baby is here" icon="heart" variant="secondary" onPress={() => router.push('/care/baby')} />
        </Card>
      )}
      <TrialCard />
      <AboutCard />
      <NudgeCard />
      <LoveCard />
      <Agenda hasBaby />
      <Button label="Add a visit" icon="calendar" variant="secondary" onPress={() => router.push('/care/visit-edit')} />
      <JournalCard />
      <PrivacyCard />
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: space.md } });
