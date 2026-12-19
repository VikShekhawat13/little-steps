import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { Button, Card, ChipGroup, EmptyState, Hero, ListRow, Screen, Text } from '@/components/ui';
import type { Child } from '@/features/household/repo';
import { DetailNotesCard } from '@/features/reminders/DetailNotesCard';
import { addDays, dayOf, formatAge, formatDuration, parseISODate, today } from '@/lib/dates';
import { useScreenStyle } from '@/features/settings/useScreenStyle';
import { useNow } from '@/lib/useNow';
import { space } from '@/theme/tokens';
import { LogRow, NoteRow } from './components';
import { DayRing } from './DayRing';
import { DayStrip } from './DayStrip';
import { GroupPanel } from './GroupPanel';
import { LivingTiles, shownOnTiles } from './LivingTiles';
import { useBabyNotes } from './notes';
import { NowCard } from './NowCard';
import { isRunning, useBabyDay } from './repo';
import { daySummary, dayStrip } from './stats';

/** The Baby tab: what runs now, the day in colour, five groups to tap, and today's list. Takes the place of Kicks after the birth. */
export function BabyHome({ babies }: { babies: Child[] }) {
  const style = useScreenStyle('baby');
  const [picked, setPicked] = useState<string | null>(null);
  const baby = babies.find((b) => b.id === picked) ?? babies[0];
  const { data } = useBabyDay(baby.id);
  const notes = useBabyNotes(baby.id, parseISODate(today()).toISOString()).data ?? [];
  const now = useNow(data?.running.length ? 1000 : 30_000);
  const day = today();
  const logs = data?.recent ?? [];
  const sum = daySummary(logs, day, now);
  const midnight = parseISODate(day).getTime();
  const nowAt = (now - midnight) / (parseISODate(addDays(day, 1)).getTime() - midnight);
  const strip = dayStrip(logs, notes.map((n) => n.at), day, now);
  const logged = logs.filter((x) => dayOf(x.at) === day);
  // Only the latest two offer details here, so the list stays calm.
  const offer = new Set(
    logged
      .filter((x) => !x.details_at && !isRunning(x))
      .slice(0, 2)
      .map((x) => x.id)
  );
  const todayRows = [
    ...logged.map((x) => ({ at: x.at, row: <LogRow key={x.id} log={x} offerDetails={offer.has(x.id)} /> })),
    ...notes.map((x) => ({ at: x.at, row: <NoteRow key={x.id} note={x} /> })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const open = (pathname: '/care/baby-notes' | '/care/growth' | '/care/firsts' | '/care/doctor' | '/care/highlights') => router.push({ pathname, params: { child: baby.id } });

  useTour('baby-3', [
    {
      target: 'baby.strip',
      icon: 'color-palette',
      title: 'Your day in colour',
      body: style === 'standard' ? 'Everything you log fills the strip, from midnight to midnight.' : 'Everything you log fills the ring. Midnight is at the top, and the hand shows now.',
    },
    {
      target: 'baby.groups',
      icon: 'flash',
      title: 'Tap a group, then what happened',
      body: 'One tap saves it with the time. Left, Right, Pumping, sleep and play run a timer that keeps going with the app closed.',
    },
    {
      target: 'baby.today',
      icon: 'create',
      title: 'Details can wait',
      body: 'Every entry counts right away. Tap a line whenever you like to add details, change the time or delete it.',
    },
    {
      target: 'baby.more',
      icon: 'star',
      title: 'Growth, firsts and reminders',
      body: 'Keep measurements and happy moments, or set a reminder for feeds. “For the doctor” puts the last week on one screen.',
    },
  ]);

  return (
    <Screen
      header={
        <Hero compact>
          <Text variant="title" tone="onHero">
            {baby.nickname}
          </Text>
          <Text variant="bodyStrong" tone="onHero">
            {formatAge(baby.birth_date)}
          </Text>
        </Hero>
      }
    >
      <Card style={[styles.stats, styles.overlap]}>
        <Stat value={`${sum.feeds || '–'}`} label="feeds today" />
        <Stat value={`${sum.nappies || '–'}`} label="nappies today" />
        <Stat value={sum.sleepMs ? formatDuration(sum.sleepMs) : '–'} label="sleep today" />
      </Card>

      {babies.length > 1 ? (
        <ChipGroup
          label="Logging for"
          options={babies.map((b) => ({ value: b.id, label: b.nickname }))}
          value={baby.id}
          onChange={(v) => v && setPicked(v)}
        />
      ) : null}

      {style === 'standard' ? (
        <>
          <LivingTiles childId={baby.id} running={data?.running ?? []} wokeAt={data?.lastSleep?.ended_at ?? null} now={now} />
          <NowCard running={(data?.running ?? []).filter((x) => !shownOnTiles(x))} wokeAt={null} now={now} />
        </>
      ) : (
        <NowCard running={data?.running ?? []} wokeAt={data?.lastSleep?.ended_at ?? null} now={now} />
      )}

      <CoachTarget id="baby.strip">
        <Card>
          {style === 'standard' ? (
            <DayStrip parts={strip} nowAt={nowAt} sum={sum} />
          ) : (
            <DayRing parts={strip} nowAt={nowAt} sum={sum} />
          )}
        </Card>
      </CoachTarget>

      <CoachTarget id="baby.groups">
        <GroupPanel childId={baby.id} day={data ?? null} sum={sum} now={now} />
      </CoachTarget>

      <CoachTarget id="baby.today" style={styles.section}>
        <View style={styles.head}>
          <Text variant="heading" style={styles.flex}>
            Today
          </Text>
          <Button
            label="See all"
            variant="ghost"
            size="md"
            onPress={() => router.push({ pathname: '/care/baby-history', params: { child: baby.id } })}
          />
        </View>
        {todayRows.length ? (
          <Card style={styles.list}>{todayRows.map((x) => x.row)}</Card>
        ) : (
          <EmptyState icon="time-outline" title="Nothing logged today" body="What you log will show here." />
        )}
        {logged.length ? <DetailNotesCard /> : null}
      </CoachTarget>

      <CoachTarget id="baby.more" style={styles.section}>
        <Text variant="heading">More about {baby.nickname}</Text>
        <Card style={styles.list}>
          <ListRow icon="sparkles" iconTone="secondary" title="Highlights" subtitle="Your weeks and months together" onPress={() => open('/care/highlights')} />
          <ListRow
            icon="stats-chart"
            iconTone="accent"
            title="Baby trends"
            subtitle="Feeds, sleep, nappies, play and growth"
            onPress={() => router.push({ pathname: '/care/highlights', params: { child: baby.id, view: 'trends' } })}
          />
          <ListRow icon="document-text" title="Baby notes" subtitle="Temperature, spit-up, skin, moving and more" onPress={() => open('/care/baby-notes')} />
          <ListRow icon="resize" iconTone="secondary" title="Growth" subtitle="Weight, length and head size" onPress={() => open('/care/growth')} />
          <ListRow icon="star" iconTone="accent" title="Firsts" subtitle="First smile, first laugh, first steps" onPress={() => open('/care/firsts')} />
          <ListRow
            icon="notifications"
            iconTone="secondary"
            title="Baby reminders"
            subtitle="Feeds, and kind notes to add details"
            onPress={() => router.push('/care/baby-reminders')}
          />
          <ListRow icon="medkit" title="For the doctor" subtitle="The last 7 days on one screen" onPress={() => open('/care/doctor')} />
        </Card>
      </CoachTarget>

      <View style={styles.section}>
        <Button label="Baby’s details" icon="happy" variant="ghost" onPress={() => router.push({ pathname: '/care/baby', params: { id: baby.id } })} />
      </View>
      <Text variant="small" tone="muted" align="center">
        This shows what you logged, not what is normal. If you are worried about your baby, call your doctor.
      </Text>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.flex}>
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
  overlap: { marginTop: -space.xxl - space.md },
  stats: { flexDirection: 'row', gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  section: { gap: space.md },
  list: { padding: space.xs },
  flex: { flex: 1 },
});
