import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { formatDuration, formatTime } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { nameOf, tapNow, tapStop, tapTimer } from './actions';
import { ACTIVITY, ago, GROUPS, type ActivityMethod, type Group, type LogKind } from './labels';
import { sameTimer, type BabyLog, type TimerKind, type useBabyDay } from './repo';
import type { daySummary } from './stats';

type Day = NonNullable<ReturnType<typeof useBabyDay>['data']>;
type Sum = ReturnType<typeof daySummary>;
type Action = { label: string; emoji: string; hint: string; wide?: boolean } & ({ timer: TimerKind; run?: undefined } | { timer?: undefined; run: () => void });

const PAST: Record<Group, { label: string; kind: LogKind }[]> = {
  eat: [{ label: 'Add a past feed', kind: 'feed' }],
  sleep: [{ label: 'Add a past sleep', kind: 'sleep' }],
  care: [
    { label: 'Past nappy', kind: 'nappy' },
    { label: 'Other past care', kind: 'activity' },
  ],
  play: [{ label: 'Add a past activity', kind: 'activity' }],
  health: [],
};

/** Five groups: tap a group, then tap what happened. */
export function GroupPanel({ childId, day, sum, now }: { childId: string; day: Day | null; sum: Sum; now: number }) {
  const { c, groups } = useTheme();
  const [group, setGroup] = useState<Group>('eat');
  const running = day?.running ?? [];
  const actions = actionsFor(group, childId, day?.ownName ?? null);

  return (
    <Card style={styles.card}>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {GROUPS.map((g) => {
          const selected = g.value === group;
          return (
            <Pressable
              key={g.value}
              accessibilityRole="tab"
              accessibilityLabel={g.label}
              accessibilityState={{ selected }}
              onPress={() => {
                void haptic.tap();
                setGroup(g.value);
              }}
              style={[
                styles.tab,
                { backgroundColor: selected ? groups[g.value].soft : c.surface, borderColor: selected ? groups[g.value].strong : c.border },
              ]}
            >
              <Text variant="heading">{g.emoji}</Text>
              <Text variant="small">{g.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text variant="small" tone="muted">
        {caption(group, day, sum, now)}
      </Text>
      <View style={styles.grid}>
        {actions.map((a) => {
          const on = a.timer ? running.find((x) => sameTimer(x, a.timer)) : undefined;
          const label = !on ? a.label : on.kind === 'sleep' ? 'Baby woke up' : `Stop ${a.label.toLowerCase()}`;
          return (
            <Pressable
              key={a.label}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityHint={on ? 'Stops the timer' : a.hint}
              onPress={() => {
                if (on) void tapStop(on);
                else if (a.timer) void tapTimer(childId, a.timer);
                else a.run();
              }}
              style={({ pressed }) => [
                styles.action,
                a.wide && styles.wide,
                { backgroundColor: groups[group].soft, borderColor: on ? groups[group].strong : groups[group].soft },
                pressed && styles.pressed,
              ]}
            >
              <Text variant="heading">{!on ? a.emoji : on.kind === 'sleep' ? '☀️' : '⏹️'}</Text>
              <Text variant="bodyStrong" style={styles.flex} numberOfLines={2}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {PAST[group].length ? (
        <View style={styles.past}>
          {PAST[group].map((p) => (
            <Button key={p.label} label={p.label} icon="time" variant="ghost" size="md" style={styles.flex} onPress={() => openForm(childId, p.kind)} />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const openForm = (child: string, kind: LogKind, method?: ActivityMethod) =>
  router.push({ pathname: '/care/baby-log', params: method ? { kind, child, method } : { kind, child } });

function actionsFor(group: Group, child: string, ownName: string | null): Action[] {
  const timer = (kind: TimerKind['kind'], method: TimerKind['method'], label: string, emoji: string, name?: string): Action => ({
    label,
    emoji,
    hint: 'Starts a timer',
    timer: { kind, method, name },
  });
  const once = (kind: 'feed' | 'nappy' | 'activity', method: Parameters<typeof tapNow>[2], label: string, emoji: string): Action => ({
    label,
    emoji,
    hint: 'Saves it now',
    run: () => void tapNow(child, kind, method),
  });
  const open = (label: string, emoji: string, go: () => void): Action => ({
    label,
    emoji,
    hint: 'Opens a page',
    run: () => {
      void haptic.tap();
      go();
    },
  });
  const play = (m: ActivityMethod) => timer('activity', m, ACTIVITY[m].label, ACTIVITY[m].emoji);
  const care = (m: ActivityMethod) => once('activity', m, ACTIVITY[m].label, ACTIVITY[m].emoji);
  switch (group) {
    case 'eat':
      return [
        timer('feed', 'breast_left', 'Left', '🤱'),
        timer('feed', 'breast_right', 'Right', '🤱'),
        once('feed', 'bottle', 'Bottle', '🍼'),
        timer('feed', 'pump', 'Pumping', '🥛'),
        once('feed', 'solids', 'Solids', '🥣'),
        once('feed', 'water', 'Water', '🥤'),
      ];
    case 'sleep':
      return [{ ...timer('sleep', null, 'Start sleep', '🌙'), wide: true }];
    case 'care':
      return [once('nappy', 'wet', 'Wet', '💧'), once('nappy', 'dirty', 'Dirty', '💩'), once('nappy', 'both', 'Both', '🧷'), care('bath'), care('massage'), care('nails')];
    case 'play':
      return [
        play('tummy'),
        play('story'),
        play('outdoors'),
        play('crawl'),
        ...(ownName ? [timer('activity', 'own', ownName, ACTIVITY.own.emoji, ownName)] : []),
        open(ownName ? 'Another one' : 'Name your own', '✏️', () => openForm(child, 'activity', 'own')),
      ];
    case 'health':
      return [
        open('Medicine', '💊', () => openForm(child, 'medicine')),
        open('Temperature', '🌡️', () => router.push({ pathname: '/care/baby-note', params: { child, kind: 'temperature' } })),
        open('Something you noticed', '📝', () => router.push({ pathname: '/care/baby-note', params: { child } })),
        open('Growth', '📏', () => router.push({ pathname: '/care/growth', params: { child } })),
        open('Firsts', '⭐', () => router.push({ pathname: '/care/firsts', params: { child } })),
        open('Vaccines', '💉', () => router.navigate({ pathname: '/calendar', params: { tab: 'schedule' } })),
      ];
  }
}

const lasted = (x: BabyLog) => (x.ended_at ? ` · ${formatDuration(Date.parse(x.ended_at) - Date.parse(x.at))}` : '');

function caption(group: Group, day: Day | null, sum: Sum, now: number): string {
  if (!day) return ' ';
  switch (group) {
    case 'eat': {
      const { lastFeed: f, lastBreast: b } = day;
      if (!f) return 'Left, Right and Pumping run a timer. The others are saved with one tap.';
      // After a bottle it still helps to know the last side.
      const side = b && b.id !== f.id ? `. Last side: ${nameOf(b)}` : '';
      return `Last: ${nameOf(f)}${lasted(f)} · ${ago(f.at, now)}${side}`;
    }
    case 'sleep': {
      const sofar = [sum.naps ? `${sum.naps} ${sum.naps === 1 ? 'nap' : 'naps'}` : null, sum.sleepMs ? `${formatDuration(sum.sleepMs)} of sleep` : null]
        .filter(Boolean)
        .join(', ');
      if (day.sleeping) return `Asleep since ${formatTime(day.sleeping.at)}${sofar ? `. Today: ${sofar}` : ''}`;
      return sofar ? `Today: ${sofar}` : 'Start when baby nods off. It keeps running with the app closed.';
    }
    case 'care':
      return day.lastNappy ? `Last nappy: ${nameOf(day.lastNappy)} · ${ago(day.lastNappy.at, now)}` : 'Saved with one tap. Details can come later.';
    case 'play':
      return sum.playMs ? `Today: ${formatDuration(sum.playMs)} together` : 'Tap to start, tap again to stop.';
    case 'health':
      return 'For your own record. You can show it at any visit.';
  }
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  tabs: { flexDirection: 'row', gap: space.xs },
  tab: { flex: 1, minHeight: 64, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  action: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: 60,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  wide: { flexBasis: '100%' },
  pressed: { transform: [{ scale: 0.97 }] },
  past: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
});
