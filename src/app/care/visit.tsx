import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { CoachTarget, useTour } from '@/components/coachmarks/Coachmarks';
import { AddField, Button, Card, CheckRow, Screen, Text } from '@/components/ui';
import { addQuestion, deleteQuestion, kindOf, setAsked, useAppointment } from '@/features/appointments/repo';
import { dayOf, formatTime, relativeDay } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function Visit() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useAppointment(id);
  const visit = data?.appointment;

  useTour(
    'visit',
    [
      {
        target: 'visit.questions',
        icon: 'help-circle',
        title: 'Never forget a question',
        body: 'Write them down as you think of them. During the visit, open this screen and tick off each one.',
      },
    ],
    !!visit
  );

  if (!visit) return <Screen noTopInset>{loading ? null : <Text tone="muted">This visit was deleted.</Text>}</Screen>;

  return (
    <Screen noTopInset>
      <Card style={styles.card}>
        <Text variant="title">
          {kindOf(visit.kind).emoji} {visit.title}
        </Text>
        <Line icon="time" text={`${relativeDay(dayOf(visit.starts_at))}, ${formatTime(visit.starts_at)}`} />
        {visit.place ? <Line icon="location" text={visit.place} /> : null}
        <Line icon="notifications" text={reminderLabel(visit.reminder_minutes)} />
        {visit.note ? <Text tone="muted">{visit.note}</Text> : null}
        <Button
          label="Edit visit"
          icon="create"
          variant="secondary"
          size="md"
          style={styles.edit}
          onPress={() => router.push({ pathname: '/care/visit-edit', params: { id: visit.id } })}
        />
      </Card>

      <CoachTarget id="visit.questions" style={styles.questions}>
        <Text variant="heading">Questions to ask</Text>
        {data.questions.length ? (
          <Card style={styles.list}>
            {data.questions.map((q) => (
              <CheckRow
                key={q.id}
                checked={!!q.asked}
                onToggle={() => void setAsked(q.id, !q.asked)}
                title={q.text}
                right={
                  <Pressable accessibilityRole="button" accessibilityLabel={`Delete question: ${q.text}`} hitSlop={10} onPress={() => void deleteQuestion(q.id)}>
                    <Ionicons name="close" size={20} color={c.textMuted} />
                  </Pressable>
                }
              />
            ))}
          </Card>
        ) : null}
        <AddField
          label="Add a question"
          placeholder="e.g. Can my partner stay overnight?"
          maxLength={280}
          buttonLabel="Add question"
          onAdd={(text) => addQuestion(visit.id, text)}
        />
      </CoachTarget>
    </Screen>
  );
}

function Line({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.line}>
      <Ionicons name={icon} size={18} color={c.secondary} />
      <Text variant="bodyStrong" style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

function reminderLabel(minutes: number | null): string {
  if (minutes == null) return 'No reminder';
  if (minutes >= 1440) return `Reminder ${minutes / 1440 === 1 ? 'a day' : `${minutes / 1440} days`} before`;
  return `Reminder ${minutes / 60 === 1 ? 'an hour' : `${minutes / 60} hours`} before`;
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  edit: { alignSelf: 'flex-start', marginTop: space.sm },
  questions: { gap: space.md },
  list: { padding: space.xs },
  flex: { flex: 1 },
});
