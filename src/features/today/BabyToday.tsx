import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { CrayonScene } from '@/components/looks/CrayonScene';
import { JungleScene } from '@/components/looks/JungleScene';
import { SkyScene } from '@/components/looks/SkyScene';
import { Button, Card, ChipGroup, Hero, Screen, Text } from '@/components/ui';
import { TrialCard } from '@/features/account/TrialCard';
import { tapStop, tapTimer } from '@/features/baby/actions';
import { ago, methodLabel } from '@/features/baby/labels';
import { useBabyDay } from '@/features/baby/repo';
import { sleepType } from '@/features/baby/stats';
import { ArrivalNewsCard } from '@/features/circle/ArrivalNews';
import { WeekCard } from '@/features/highlights/WeekCard';
import type { Child } from '@/features/household/repo';
import { formatAge, formatTime, greeting } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Agenda } from './Agenda';
import { JournalCard, PrivacyCard, QuickActions } from './parts';
import { AboutCard } from './AboutCard';
import { NeedsYou } from '@/features/today/NeedsYou';
import { NudgeCard } from './NudgeCard';

/** Today for new parents: what happened last, and the quickest way to note the next thing. */
export function BabyToday({ babies, name }: { babies: Child[]; name: string }) {
  const { look } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const baby = babies.find((b) => b.id === picked) ?? babies[0];
  const { data } = useBabyDay(baby.id);
  const now = useNow(30_000);
  const sleeping = data?.sleeping ?? null;

  useTour('today-baby-3', [
    {
      icon: 'heart',
      title: 'Your home for life with baby',
      body: 'This screen now shows your baby’s day. The Baby tab has feeds, nappies, sleep, growth and firsts. The tab next to it is just for you.',
    },
    {
      target: 'today.last',
      icon: 'time',
      title: 'When was the last one?',
      body: 'The question of every 3 am. The last feed, nappy and sleep are always right here.',
    },
    {
      target: 'today.actions',
      icon: 'flash',
      title: 'Note it in seconds',
      body: 'Save a feed, a nappy, a nap or something you noticed, without leaving this screen for long.',
    },
  ]);

  const log = (kind: 'feed' | 'nappy') => router.push({ pathname: '/care/baby-log', params: { kind, child: baby.id } });
  const sleep = () => void (sleeping ? tapStop(sleeping) : tapTimer(baby.id, { kind: 'sleep', method: null }));

  const last = [
    { label: 'Feed', value: data?.lastFeed ? ago(data.lastFeed.at, now) : '–', sub: data?.lastFeed ? methodLabel(data.lastFeed.method) : null },
    { label: 'Nappy', value: data?.lastNappy ? ago(data.lastNappy.at, now) : '–', sub: data?.lastNappy ? methodLabel(data.lastNappy.method) : null },
    sleeping
      ? { label: 'Asleep', value: ago(sleeping.at, now).replace(' ago', ''), sub: `since ${formatTime(sleeping.at)}` }
      : { label: 'Woke up', value: data?.lastSleep?.ended_at ? ago(data.lastSleep.ended_at, now) : '–', sub: data?.lastSleep ? methodLabel(sleepType(data.lastSleep)) : null },
  ];

  return (
    <Screen
      header={
        <Hero scene={look === 'jungle' ? <JungleScene weeks={40} /> : look === 'crayon' ? <CrayonScene weeks={40} /> : look === 'sky' ? <SkyScene weeks={40} baby /> : undefined}>
          <Text variant="bodyStrong" tone="onHero" style={styles.dim}>
            {greeting()}
            {name ? `, ${name}` : ''} 👋
          </Text>
          <Text variant="display" tone="onHero">
            {babies.map((x) => x.nickname).join(' & ')}
          </Text>
          <Text variant="bodyStrong" tone="onHero" style={styles.dim}>
            {formatAge(baby.birth_date)}
          </Text>
        </Hero>
      }
    >
      <CoachTarget id="today.last" style={styles.overlap}>
        <Card style={styles.last} onPress={() => router.navigate('/kicks')} accessibilityLabel={`Last: ${last.map((l) => `${l.label} ${l.value}`).join(', ')}. Open the Baby tab`}>
          {last.map((l) => (
            <View key={l.label} style={styles.flex}>
              <Text variant="label" tone="muted" align="center">
                {l.label.toUpperCase()}
              </Text>
              <Text variant="bodyStrong" align="center">
                {l.value}
              </Text>
              {l.sub ? (
                <Text variant="small" tone="muted" align="center">
                  {l.sub}
                </Text>
              ) : null}
            </View>
          ))}
        </Card>
      </CoachTarget>

      {babies.length > 1 ? (
        <ChipGroup label="Showing" compact options={babies.map((b) => ({ value: b.id, label: b.nickname }))} value={baby.id} onChange={(v) => v && setPicked(v)} />
      ) : null}

      <ArrivalNewsCard />
      <TrialCard />
      <AboutCard />
      <NeedsYou />
      <NudgeCard />
      <QuickActions
        actions={[
          { icon: 'nutrition', label: 'Feed', status: 'ADD ONE', run: () => log('feed') },
          { icon: 'water', label: 'Nappy', status: 'ADD ONE', run: () => log('nappy') },
          { icon: sleeping ? 'sunny' : 'moon', label: sleeping ? 'Baby woke up' : 'Sleep', status: sleeping ? 'TAP TO STOP' : 'TAP TO START', run: sleep },
          { icon: 'create', label: 'Baby note', status: 'ANYTHING YOU NOTICED', run: () => router.push({ pathname: '/care/baby-note', params: { child: baby.id } }) },
        ]}
      />

      <WeekCard key={baby.id} baby={baby} />

      <Agenda hasBaby />
      <Button label="Add a visit" icon="calendar" variant="secondary" onPress={() => router.push('/care/visit-edit')} />

      <JournalCard />
      <PrivacyCard />
    </Screen>
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.92 },
  overlap: { marginTop: -space.xxl - space.md },
  last: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1, gap: 2 },
});
