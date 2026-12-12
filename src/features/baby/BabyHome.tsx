import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { Button, Card, ChipGroup, EmptyState, Hero, ListRow, Screen, showToast, Text } from '@/components/ui';
import type { Child } from '@/features/household/repo';
import { dayOf, formatAge, formatDuration, formatStopwatch, formatTime, parseISODate, today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useNow } from '@/lib/useNow';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { LogRow, NoteRow } from './components';
import { useBabyNotes } from './notes';
import { ago, FEED_OPTIONS, methodLabel, NAPPY_OPTIONS, type FeedMethod, type LogKind, type NappyMethod } from './labels';
import { logNow, toggleSleep, useBabyDay } from './repo';
import { daySummary } from './stats';

const QUICK_FEEDS = FEED_OPTIONS.slice(0, 3);

/** The Baby tab: one-tap logs for tired parents. Takes the place of Kicks after the birth. */
export function BabyHome({ babies }: { babies: Child[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const baby = babies.find((b) => b.id === picked) ?? babies[0];
  const { data } = useBabyDay(baby.id);
  const notes = useBabyNotes(baby.id, parseISODate(today()).toISOString()).data ?? [];
  const sleeping = data?.sleeping ?? null;
  const now = useNow(sleeping ? 1000 : 30_000);
  const sum = daySummary(data?.recent ?? [], today(), now);
  const todayRows = [
    ...(data?.recent ?? []).filter((x) => dayOf(x.at) === today()).map((x) => ({ at: x.at, row: <LogRow key={x.id} log={x} /> })),
    ...notes.map((x) => ({ at: x.at, row: <NoteRow key={x.id} note={x} /> })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const open = (pathname: '/care/baby-notes' | '/care/growth' | '/care/firsts' | '/care/doctor' | '/care/highlights') => router.push({ pathname, params: { child: baby.id } });

  useTour('baby-2', [
    {
      target: 'baby.feed',
      icon: 'flash',
      title: 'One tap, half asleep',
      body: 'Tap Left, Right or Bottle and the feed is saved with the time. Nappies work the same way.',
    },
    {
      target: 'baby.sleep',
      icon: 'moon',
      title: 'Sleep timer',
      body: 'Start it when baby nods off and stop it when baby wakes. It keeps running with the app closed.',
    },
    {
      target: 'baby.today',
      icon: 'create',
      title: 'Fix or add details',
      body: 'Tap any line to change the time, add an amount, nappy colour or a note, or delete it.',
    },
    {
      target: 'baby.more',
      icon: 'star',
      title: 'Growth, firsts and notes',
      body: 'Keep measurements, happy moments and anything you noticed. “For the doctor” puts the last week on one screen.',
    },
  ]);

  const quick = async (kind: 'feed' | 'nappy', method: FeedMethod | NappyMethod) => {
    void haptic.strong();
    await logNow(baby.id, kind, method);
    showToast(`${methodLabel(method)} ${kind === 'feed' ? 'feed' : 'nappy'} saved. Tap it below to add details`, 'checkmark-circle');
  };

  const sleep = async () => {
    void haptic.strong();
    const r = await toggleSleep(baby.id);
    showToast(r === 'started' ? 'Sweet dreams' : 'Good morning, little one', r === 'started' ? 'moon' : 'sunny');
  };

  const add = (kind: LogKind) => router.push({ pathname: '/care/baby-log', params: { kind, child: baby.id } });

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
        <Stat value={`${sum.feeds}`} label="feeds today" />
        <Stat value={`${sum.nappies}`} label="nappies today" />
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

      <CoachTarget id="baby.feed">
        <QuickCard
          emoji="🍼"
          title="Feed"
          sub={data?.lastFeed ? `Last: ${ago(data.lastFeed.at, now)}${sideOf(data.lastFeed.method)}` : 'Tap to save one now'}
          onMore={() => add('feed')}
        >
          {QUICK_FEEDS.map((o) => (
            <Tap key={o.value} label={o.label} hint="Saves a feed now" onPress={() => void quick('feed', o.value)} />
          ))}
        </QuickCard>
      </CoachTarget>

      <QuickCard
        emoji="💧"
        title="Nappy"
        sub={data?.lastNappy ? `Last: ${ago(data.lastNappy.at, now)}` : 'Tap to save one now'}
        onMore={() => add('nappy')}
      >
        {NAPPY_OPTIONS.map((o) => (
          <Tap key={o.value} label={o.label} hint="Saves a nappy change now" onPress={() => void quick('nappy', o.value)} />
        ))}
      </QuickCard>

      <CoachTarget id="baby.sleep">
        <QuickCard
          emoji="😴"
          title="Sleep"
          sub={sleeping ? `Asleep since ${formatTime(sleeping.at)}` : 'Start when baby nods off'}
          onMore={() => add('sleep')}
        >
          <Button
            label={sleeping ? `Baby woke up · ${formatStopwatch(now - Date.parse(sleeping.at))}` : 'Start sleep'}
            icon={sleeping ? 'sunny' : 'moon'}
            variant={sleeping ? 'primary' : 'secondary'}
            onPress={() => void sleep()}
            style={styles.flex}
          />
        </QuickCard>
      </CoachTarget>

      <Button label="Log a medicine" icon="medical" variant="secondary" onPress={() => add('medicine')} />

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
          <EmptyState icon="time-outline" title="Nothing logged today" body="Feeds, nappies, sleep, medicine and notes will show here." />
        )}
      </CoachTarget>

      <CoachTarget id="baby.more" style={styles.section}>
        <Text variant="heading">More about {baby.nickname}</Text>
        <Card style={styles.list}>
          <ListRow icon="sparkles" iconTone="secondary" title="Highlights and trends" subtitle="Your weeks and months together" onPress={() => open('/care/highlights')} />
          <ListRow icon="document-text" title="Baby notes" subtitle="Temperature, spit-up, skin, moving and more" onPress={() => open('/care/baby-notes')} />
          <ListRow icon="resize" iconTone="secondary" title="Growth" subtitle="Weight, length and head size" onPress={() => open('/care/growth')} />
          <ListRow icon="star" iconTone="accent" title="Firsts" subtitle="First smile, first laugh, first steps" onPress={() => open('/care/firsts')} />
          <ListRow icon="medkit" title="For the doctor" subtitle="The last 7 days on one screen" onPress={() => open('/care/doctor')} />
        </Card>
      </CoachTarget>

      <View style={styles.section}>
        <Button label="Baby’s details" icon="happy" variant="ghost" onPress={() => router.push({ pathname: '/care/baby', params: { id: baby.id } })} />
        {baby.pregnancy_id ? <Button label="Kick counter history" icon="footsteps" variant="ghost" onPress={() => router.push('/kick/history')} /> : null}
      </View>
      <Text variant="small" tone="muted" align="center">
        This shows what you logged, not what is normal. If you are worried about your baby, call your doctor.
      </Text>
    </Screen>
  );
}

const sideOf = (method: string | null) => (methodLabel(method) ? ` · ${methodLabel(method)}` : '');

function QuickCard({ emoji, title, sub, onMore, children }: { emoji: string; title: string; sub: string; onMore: () => void; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Card style={styles.quick}>
      <View style={styles.head}>
        <Text variant="title">{emoji}</Text>
        <View style={styles.flex}>
          <Text variant="heading">{title}</Text>
          <Text variant="small" tone="muted">
            {sub}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add a ${title.toLowerCase()} with details or another time`}
          hitSlop={8}
          onPress={() => {
            void haptic.tap();
            onMore();
          }}
          style={[styles.more, { backgroundColor: c.surfaceAlt }]}
        >
          <Ionicons name="add" size={22} color={c.text} />
        </Pressable>
      </View>
      <View style={styles.taps}>{children}</View>
    </Card>
  );
}

function Tap({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.tap, { backgroundColor: pressed ? c.primary : c.primarySoft }, pressed && styles.pressed]}
    >
      {({ pressed }) => (
        <Text variant="bodyStrong" style={{ color: pressed ? c.textOnPrimary : c.text }}>
          {label}
        </Text>
      )}
    </Pressable>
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
  quick: { gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  more: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  taps: { flexDirection: 'row', gap: space.sm },
  tap: { flex: 1, minHeight: 60, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
  section: { gap: space.md },
  list: { padding: space.xs },
  flex: { flex: 1 },
});
