import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { Button, EmptyState, Hero, Screen, Segmented, Text } from '@/components/ui';
import { VisitRow } from '@/features/appointments/components';
import { useAppointments } from '@/features/appointments/repo';
import { visitIsOver } from '@/features/appointments/timing';
import { ListsView } from '@/features/checklists/ListsView';
import { ScheduleView } from '@/features/schedules/components';
import { dayOf, formatTime, relativeDay, today } from '@/lib/dates';
import { space } from '@/theme/tokens';

type Part = 'visits' | 'schedule' | 'lists';

/** Organise: visits, vaccines and tests, and lists. */
export default function Organise() {
  const { data } = useAppointments();
  // Kept in the address, so other screens can open a part directly.
  const { tab = 'visits' } = useLocalSearchParams<{ tab?: Part }>();
  const [showPast, setShowPast] = useState(false);

  useTour('organise', [
    {
      target: 'calendar.tabs',
      icon: 'calendar',
      title: 'Everything to plan or do',
      body: 'Visits are your appointments. Vaccines & tests have the usual times, which you can change. Lists are for packing, shopping and paperwork.',
    },
    {
      target: 'calendar.add',
      icon: 'notifications',
      title: 'Add a visit',
      body: 'Save the date, get a reminder, and collect questions to ask the doctor.',
    },
  ]);

  const visits = data ?? [];
  // Today's visits stay on top all day, also after they have started.
  const upcoming = visits.filter((v) => dayOf(v.starts_at) >= today());
  const past = visits.filter((v) => dayOf(v.starts_at) < today()).reverse();
  // The header names the next visit still ahead; one earlier today stays in the list below.
  const next = upcoming.find((v) => !visitIsOver(v.starts_at));

  return (
    <Screen
      header={
        <Hero compact>
          <Text variant="title" tone="onHero">
            Organise
          </Text>
          <Text variant="bodyStrong" tone="onHero">
            {next ? `Next visit: ${relativeDay(dayOf(next.starts_at))}, ${formatTime(next.starts_at)}` : 'No visits planned'}
          </Text>
        </Hero>
      }
    >
      <CoachTarget id="calendar.tabs" style={styles.overlap}>
        <Segmented<Part>
          accessibilityLabel="Show"
          value={tab}
          onChange={(t) => router.setParams({ tab: t })}
          options={[
            { value: 'visits', label: 'Visits' },
            { value: 'schedule', label: 'Vaccines' },
            { value: 'lists', label: 'Lists' },
          ]}
        />
      </CoachTarget>
      {tab === 'schedule' ? (
        <ScheduleView />
      ) : tab === 'lists' ? (
        <ListsView />
      ) : (
        <>
          <CoachTarget id="calendar.add">
            <Button label="Add a visit" icon="add" onPress={() => router.push('/care/visit-edit')} />
          </CoachTarget>
          {upcoming.length ? (
            upcoming.map((v) => <VisitRow key={v.id} visit={v} />)
          ) : (
            <EmptyState icon="calendar-outline" title="No visits planned" body="Add your next check-up and Little Steps will remind you." />
          )}
          {past.length ? (
            <View style={styles.past}>
              <Button
                label={showPast ? 'Hide past visits' : `Show past visits (${past.length})`}
                icon={showPast ? 'chevron-up' : 'chevron-down'}
                variant="ghost"
                size="md"
                onPress={() => setShowPast((s) => !s)}
              />
              {showPast ? past.map((v) => <VisitRow key={v.id} visit={v} />) : null}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ overlap: { marginTop: -space.xxl - space.xs }, past: { gap: space.md } });
