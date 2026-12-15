import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, softDeleteRows, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { parseISODate, today } from '@/lib/dates';
import { track } from '@/features/analytics/usage';

export type AppointmentKind = 'checkup' | 'scan' | 'vaccine' | 'class' | 'baby' | 'other';
export const APPOINTMENT_KINDS: readonly { value: AppointmentKind; label: string; emoji: string }[] = [
  { value: 'checkup', label: 'Check-up', emoji: '🩺' },
  { value: 'scan', label: 'Scan or test', emoji: '🖥️' },
  { value: 'vaccine', label: 'Vaccine', emoji: '💉' },
  { value: 'baby', label: 'Baby’s doctor', emoji: '👶' },
  { value: 'class', label: 'Class', emoji: '🧘' },
  { value: 'other', label: 'Other', emoji: '📌' },
];
export const kindOf = (k: string) => APPOINTMENT_KINDS.find((x) => x.value === k) ?? APPOINTMENT_KINDS[5];

export type Appointment = {
  id: string;
  starts_at: string;
  kind: AppointmentKind;
  title: string;
  place: string | null;
  note: string | null;
  reminder_minutes: number | null;
};
export type Question = { id: string; text: string; asked: number; sort: number };
export type AppointmentInput = Omit<Appointment, 'id'>;

const COLS = 'id, starts_at, kind, title, place, note, reminder_minutes';
const clean = (s: string | null) => s?.trim() || null;
const tidy = (a: AppointmentInput) => ({ ...a, title: a.title.trim(), place: clean(a.place), note: clean(a.note) });

export async function listAppointments(): Promise<(Appointment & { open_questions: number })[]> {
  const { db } = getDatabase();
  return db.getAllAsync(
    `SELECT ${COLS}, (SELECT COUNT(*) FROM appointment_question q
       WHERE q.appointment_id = appointment.id AND q.deleted_at IS NULL AND q.asked = 0) AS open_questions
     FROM appointment WHERE deleted_at IS NULL ORDER BY starts_at`
  );
}

export async function createAppointment(input: AppointmentInput): Promise<string> {
  const id = await insertRow('appointment', await currentHouseholdId(), tidy(input));
  track('feature_used', { feature: 'visit', action: 'saved' });
  return id;
}

export async function updateAppointment(id: string, input: AppointmentInput) {
  await updateRow('appointment', id, tidy(input));
}

async function listQuestions(appointmentId: string): Promise<Question[]> {
  const { db } = getDatabase();
  return db.getAllAsync<Question>(
    'SELECT id, text, asked, sort FROM appointment_question WHERE appointment_id = ? AND deleted_at IS NULL ORDER BY sort, created_at',
    [appointmentId]
  );
}

export async function deleteAppointment(id: string) {
  await softDeleteRows('appointment_question', (await listQuestions(id)).map((q) => q.id));
  await softDeleteRow('appointment', id);
}

export async function addQuestion(appointmentId: string, text: string) {
  await insertRow('appointment_question', await currentHouseholdId(), {
    appointment_id: appointmentId,
    text: text.trim(),
    asked: 0,
    sort: Date.now(),
  });
  track('feature_used', { feature: 'visit', action: 'question_added' });
}

export const setAsked = (id: string, asked: boolean) => updateRow('appointment_question', id, { asked: asked ? 1 : 0 });
export const deleteQuestion = (id: string) => softDeleteRow('appointment_question', id);

export function useAppointments() {
  return useQuery(['appointment', 'appointment_question'], listAppointments);
}

export function useAppointment(id: string) {
  return useQuery(
    ['appointment', 'appointment_question'],
    async ({ db }) => {
      const appointment = await db.getFirstAsync<Appointment>(
        `SELECT ${COLS} FROM appointment WHERE id = ? AND deleted_at IS NULL`,
        [id]
      );
      return { appointment, questions: appointment ? await listQuestions(id) : [] };
    },
    [id]
  );
}

/** Questions not asked yet, for visits from today on. */
export function useOpenQuestions() {
  return useQuery(['appointment', 'appointment_question'], ({ db }) =>
    db.getAllAsync<Question>(
      `SELECT q.id, q.text, q.asked, q.sort FROM appointment_question q JOIN appointment a ON a.id = q.appointment_id
       WHERE q.deleted_at IS NULL AND a.deleted_at IS NULL AND q.asked = 0 AND a.starts_at >= ? ORDER BY a.starts_at, q.sort`,
      [parseISODate(today()).toISOString()]
    )
  );
}
