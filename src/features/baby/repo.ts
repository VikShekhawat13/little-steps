import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { addDays, dayOf, parseISODate, today } from '@/lib/dates';
import type { FeedMethod, LogKind, NappyMethod, StoolColor, StoolSize, StoolTexture } from './labels';

export type BabyLog = {
  id: string;
  child_id: string;
  kind: LogKind;
  at: string;
  ended_at: string | null;
  method: FeedMethod | NappyMethod | null;
  amount_ml: number | null;
  name: string | null;
  dose: string | null;
  note: string | null;
  stool_color: StoolColor | null;
  stool_texture: StoolTexture | null;
  stool_size: StoolSize | null;
};
export type BabyLogInput = Omit<BabyLog, 'id'>;

const COLS = 'id, child_id, kind, at, ended_at, method, amount_ml, name, dose, note, stool_color, stool_texture, stool_size';
const clean = (s: string | null) => s?.trim() || null;
const tidy = (x: BabyLogInput) => ({ ...x, name: clean(x.name), dose: clean(x.dose), note: clean(x.note) });

const blank = { ended_at: null, method: null, amount_ml: null, name: null, dose: null, note: null, stool_color: null, stool_texture: null, stool_size: null };

/** One tap: saves it as happening now. Details can be added later. */
export async function logNow(childId: string, kind: 'feed' | 'nappy', method: FeedMethod | NappyMethod): Promise<string> {
  return insertRow('baby_log', await currentHouseholdId(), {
    ...blank,
    child_id: childId,
    kind,
    method,
    at: new Date().toISOString(),
  });
}

export async function createLog(input: BabyLogInput): Promise<string> {
  return insertRow('baby_log', await currentHouseholdId(), tidy(input));
}
export const updateLog = (id: string, input: BabyLogInput) => updateRow('baby_log', id, tidy(input));
export const deleteLog = (id: string) => softDeleteRow('baby_log', id);

async function runningSleep(childId: string): Promise<BabyLog | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<BabyLog>(
    `SELECT ${COLS} FROM baby_log WHERE child_id = ? AND kind = 'sleep' AND ended_at IS NULL AND deleted_at IS NULL ORDER BY at DESC LIMIT 1`,
    [childId]
  );
}

/** Starts a sleep, or ends the one that is running (whichever phone started it). */
export async function toggleSleep(childId: string): Promise<'started' | 'ended'> {
  const running = await runningSleep(childId);
  const now = new Date().toISOString();
  if (running) {
    await updateRow('baby_log', running.id, { ended_at: now });
    return 'ended';
  }
  await insertRow('baby_log', await currentHouseholdId(), { ...blank, child_id: childId, kind: 'sleep', at: now });
  return 'started';
}

export function useBabyDay(childId: string | undefined) {
  return useQuery(
    ['baby_log'],
    async ({ db }) => {
      if (!childId) return null;
      // One extra day back: a sleep that began yesterday evening still counts towards today.
      const from = parseISODate(addDays(today(), -1)).toISOString();
      const [recent, lastFeed, lastNappy, sleeping, lastSleep] = await Promise.all([
        db.getAllAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE child_id = ? AND deleted_at IS NULL AND at >= ? ORDER BY at DESC`, [childId, from]),
        db.getFirstAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE child_id = ? AND kind = 'feed' AND deleted_at IS NULL ORDER BY at DESC LIMIT 1`, [childId]),
        db.getFirstAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE child_id = ? AND kind = 'nappy' AND deleted_at IS NULL ORDER BY at DESC LIMIT 1`, [childId]),
        runningSleep(childId),
        db.getFirstAsync<BabyLog>(
          `SELECT ${COLS} FROM baby_log WHERE child_id = ? AND kind = 'sleep' AND ended_at IS NOT NULL AND deleted_at IS NULL ORDER BY ended_at DESC LIMIT 1`,
          [childId]
        ),
      ]);
      return { recent, lastFeed, lastNappy, sleeping, lastSleep };
    },
    [childId, dayOf(new Date().toISOString())]
  );
}

/** Everything logged on the days `from`..`to`, oldest first, plus the evening before (a sleep can run past midnight). */
export function useLogsBetween(childId: string, from: string, to: string) {
  return useQuery(
    ['baby_log'],
    ({ db }) =>
      db.getAllAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE child_id = ? AND deleted_at IS NULL AND at >= ? AND at < ? ORDER BY at`, [
        childId,
        parseISODate(addDays(from, -1)).toISOString(),
        parseISODate(addDays(to, 1)).toISOString(),
      ]),
    [childId, from, to]
  );
}

export function useBabyHistory(childId: string | undefined, kind: LogKind | null, limit = 200) {
  return useQuery(
    ['baby_log'],
    async ({ db }) =>
      childId
        ? db.getAllAsync<BabyLog>(
            `SELECT ${COLS} FROM baby_log WHERE child_id = ? AND deleted_at IS NULL ${kind ? 'AND kind = ?' : ''} ORDER BY at DESC LIMIT ?`,
            kind ? [childId, kind, limit] : [childId, limit]
          )
        : [],
    [childId, kind, limit]
  );
}

export function useBabyLog(id: string | undefined) {
  return useQuery(
    ['baby_log'],
    async ({ db }) =>
      id ? db.getFirstAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE id = ? AND deleted_at IS NULL`, [id]) : null,
    [id]
  );
}
