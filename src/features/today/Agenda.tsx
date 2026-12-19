import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { useQuery } from '@/db/useQuery';
import { VisitRow } from '@/features/appointments/components';
import { listAppointments } from '@/features/appointments/repo';
import { visitIsOver } from '@/features/appointments/timing';
import { listItemsDueBy } from '@/features/checklists/repo';
import { getRunningContraction } from '@/features/contractions/repo';
import { useKicksToday } from '@/features/kicks/repo';
import { listScheduleItems } from '@/features/schedules/repo';
import { addDays, dayOf, formatTime, relativeDay, today } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** How far ahead Today looks. */
const DAYS_AHEAD = 14;
const MAX_ROWS = 4;

/** Where the Vaccines & tests part of Organise lives. */
export const SCHEDULE_HREF: Href = { pathname: '/calendar', params: { tab: 'schedule' } };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What is going on and what is coming up in the next two weeks, gathered from every feature. */
export function Agenda({ hasBaby }: { hasBaby: boolean }) {
  const { c } = useTheme();
  const kicks = useKicksToday().data;
  const { data } = useQuery(
    ['appointment', 'appointment_question', 'schedule_item', 'pregnancy', 'child', 'checklist_item', 'contraction'],
    async () => {
      const from = today();
      const until = addDays(from, DAYS_AHEAD);
      const [visits, schedule, items, contraction] = await Promise.all([
        listAppointments(),
        listScheduleItems(),
        listItemsDueBy(until),
        getRunningContraction(),
      ]);
      const planned = schedule.items.filter(
        (i) => i.status === 'planned' && i.date && !schedule.subjects.find((s) => s.id === i.subject_id)?.over
      );
      return {
        contraction,
        // A visit stays here until an hour after it starts (it may still be going on), then it's past.
        visits: visits.filter((v) => !visitIsOver(v.starts_at) && dayOf(v.starts_at) <= until),
        soon: planned.filter((i) => i.date! >= from && i.date! <= until),
        started: planned.filter((i) => i.date! < from).length,
        items,
      };
    },
    [today()]
  );
  if (!data) return null;

  const movement = !hasBaby && kicks && (kicks.count > 0 || kicks.active) ? kicks : null;
  const nothing = !movement && !data.contraction && !data.visits.length && !data.soon.length && !data.started && !data.items.length;

  return (
    <>
      <Text variant="heading">Today and coming up</Text>

      {data.contraction ? (
        <Row
          icon="timer"
          color={c.danger}
          title="Contraction timer is running"
          body={`Started at ${formatTime(data.contraction.started_at)}. Tap to open it.`}
          href="/care/contractions"
        />
      ) : null}

      {movement ? (
        <Row
          icon="footsteps"
          color={c.primary}
          title={`${plural(movement.count, 'movement')} logged today`}
          body={
            movement.active
              ? 'A counting session is running. Tap Count kicks to resume.'
              : movement.lastAt
                ? `Last one at ${formatTime(movement.lastAt)}`
                : ''
          }
          href="/kicks"
        />
      ) : null}

      {data.visits.slice(0, MAX_ROWS).map((v) => (
        <VisitRow key={v.id} visit={v} />
      ))}

      {data.soon.length ? (
        <Row
          icon="medkit"
          color={c.secondary}
          title={`${plural(data.soon.length, 'vaccine or test', 'vaccines and tests')} in the next 2 weeks`}
          body={names(data.soon.map((i) => i.name))}
          href={SCHEDULE_HREF}
        />
      ) : null}

      {data.started ? (
        <Row
          icon="checkmark-done"
          color={c.accent}
          title={`${plural(data.started, 'vaccine or test', 'vaccines and tests')} not ticked yet`}
          body="Already done? Tick them off when you have a minute."
          href={SCHEDULE_HREF}
        />
      ) : null}

      {data.items.slice(0, MAX_ROWS).map((i) => (
        <Row
          key={i.id}
          icon="checkbox-outline"
          color={c.accent}
          title={i.text}
          body={`Do it by: ${relativeDay(i.due_date!)}`}
          href={{ pathname: '/care/list', params: { id: i.checklist_id } }}
        />
      ))}
      {data.items.length > MAX_ROWS ? (
        <Row icon="list" color={c.accent} title={`${data.items.length - MAX_ROWS} more to do`} body="See them in Organise" href={{ pathname: '/calendar', params: { tab: 'lists' } }} />
      ) : null}

      {nothing ? (
        <Card style={styles.row}>
          <Ionicons name="sunny" size={28} color={c.warning} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">Nothing on your plate</Text>
            <Text variant="small" tone="muted">
              Visits, vaccines and list items for the next 2 weeks show up here.
            </Text>
          </View>
        </Card>
      ) : null}
    </>
  );
}

const names = (all: string[]) => (all.length > 3 ? `${all.slice(0, 3).join(', ')} and ${all.length - 3} more` : all.join(', '));

function Row({ icon, color, title, body, href }: { icon: keyof typeof Ionicons.glyphMap; color: string; title: string; body: string; href: Href }) {
  const { c } = useTheme();
  return (
    <Card style={styles.row} onPress={() => router.navigate(href)} accessibilityLabel={`${title}. ${body}`}>
      <Ionicons name={icon} size={28} color={color} />
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        {body ? (
          <Text variant="small" tone="muted">
            {body}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  flex: { flex: 1 },
});
