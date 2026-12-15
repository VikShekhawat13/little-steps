import { schedulePacks, type ScheduleCategory, type ScheduleKind, type SchedulePack } from '@/content/schedules';
import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { ensureRows, insertRow, softDeleteRow, softDeleteRows, updateRow } from '@/db/write';
import { currentHouseholdId, getActivePregnancy, listChildren } from '@/features/household/repo';
import { PREGNANCY_DAYS } from '@/features/household/pregnancy';
import { addAge, addDays } from '@/lib/dates';
import { stableId } from '@/lib/ids';
import { track } from '@/features/analytics/usage';

export type ScheduleStatus = 'planned' | 'done' | 'skipped';
type ScheduleRow = {
  id: string;
  subject: 'pregnancy' | 'child';
  subject_id: string;
  kind: ScheduleKind;
  name: string;
  category: ScheduleCategory;
  due_after: string | null;
  when_label: string | null;
  due_date: string | null;
  status: ScheduleStatus;
  done_date: string | null;
  note: string | null;
  template_ref: string | null;
  sort: number;
};
export type ScheduleItem = ScheduleRow & {
  /** The date the parents chose, or the one worked out from the due date or birth date. */
  date: string | null;
};
export type ScheduleSubject = { subject: 'pregnancy' | 'child'; id: string; name: string; anchor: string; over: boolean };

const COLS =
  'id, subject, subject_id, kind, name, category, due_after, when_label, due_date, status, done_date, note, template_ref, sort';

/** Dates are worked out when read, so they follow a corrected due date or birth date by themselves. */
export function itemDate(row: Pick<ScheduleRow, 'due_date' | 'due_after'>, anchor: string | undefined): string | null {
  if (row.due_date) return row.due_date;
  return row.due_after && anchor ? addAge(anchor, row.due_after) : null;
}

/** Who vaccines and tests can belong to: the pregnancy and each baby. */
export async function listSubjects(): Promise<ScheduleSubject[]> {
  const [pregnancy, children] = await Promise.all([getActivePregnancy(), listChildren()]);
  const subjects: ScheduleSubject[] = children.map((x) => ({
    subject: 'child',
    id: x.id,
    name: x.nickname,
    anchor: x.birth_date,
    over: false,
  }));
  if (pregnancy) {
    subjects.push({
      subject: 'pregnancy',
      id: pregnancy.id,
      name: 'Pregnancy',
      anchor: addDays(pregnancy.due_date, -PREGNANCY_DAYS),
      over: pregnancy.status !== 'active',
    });
  }
  return subjects;
}

export async function listScheduleItems(): Promise<{ subjects: ScheduleSubject[]; items: ScheduleItem[] }> {
  const { db } = getDatabase();
  const [subjects, rows] = await Promise.all([
    listSubjects(),
    db.getAllAsync<ScheduleRow>(`SELECT ${COLS} FROM schedule_item WHERE deleted_at IS NULL`),
  ]);
  const anchors = new Map(subjects.map((s) => [s.id, s.anchor]));
  const items = rows
    .filter((r) => anchors.has(r.subject_id))
    .map((r) => ({ ...r, date: itemDate(r, anchors.get(r.subject_id)) }))
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.sort - b.sort);
  return { subjects, items };
}

export async function addSchedulePack(pack: SchedulePack, subjectId: string) {
  const householdId = await currentHouseholdId();
  const rows = await Promise.all(
    pack.items.map(async (item, sort) => ({
      id: await stableId(`${subjectId}:${pack.id}:${item.ref}`),
      values: {
        subject: pack.subject,
        subject_id: subjectId,
        kind: pack.kind,
        name: item.name,
        category: item.category,
        due_after: item.after,
        when_label: item.when,
        due_date: null,
        status: 'planned',
        done_date: null,
        note: null,
        template_ref: `${pack.id}:${item.ref}`,
        sort,
      },
    }))
  );
  await ensureRows('schedule_item', householdId, rows);
}

export const packOf = (item: Pick<ScheduleItem, 'template_ref'>) =>
  schedulePacks.find((p) => item.template_ref?.startsWith(`${p.id}:`)) ?? null;

/** Takes a whole ready-made list away again. */
export async function removeSchedulePack(packId: string, subjectId: string) {
  const { items } = await listScheduleItems();
  await softDeleteRows(
    'schedule_item',
    items.filter((i) => i.subject_id === subjectId && i.template_ref?.startsWith(`${packId}:`)).map((i) => i.id)
  );
}

export type ScheduleInput = Pick<ScheduleRow, 'name' | 'kind' | 'due_date' | 'status' | 'done_date' | 'note'>;
const tidy = (i: ScheduleInput) => ({
  ...i,
  name: i.name.trim(),
  note: i.note?.trim() || null,
  done_date: i.status === 'done' ? i.done_date : null,
});

export async function createScheduleItem(subject: ScheduleSubject, input: ScheduleInput) {
  await insertRow('schedule_item', await currentHouseholdId(), {
    ...tidy(input),
    subject: subject.subject,
    subject_id: subject.id,
    category: 'custom',
    due_after: null,
    when_label: null,
    template_ref: null,
    sort: 0,
  });
  track('feature_used', { feature: 'calendar', action: 'item_added' });
}

export const updateScheduleItem = (id: string, input: ScheduleInput) => updateRow('schedule_item', id, tidy(input));
export const setScheduleStatus = (id: string, status: ScheduleStatus, doneDate: string | null) =>
  updateRow('schedule_item', id, { status, done_date: status === 'done' ? doneDate : null });
export const deleteScheduleItem = (id: string) => softDeleteRow('schedule_item', id);

export function useSchedule() {
  return useQuery(['schedule_item', 'pregnancy', 'child'], listScheduleItems);
}
