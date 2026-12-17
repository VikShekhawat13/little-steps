import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';
import { addDays, dayOf, parseISODate, today } from '@/lib/dates';
import { uuidv7 } from '@/lib/ids';
import { KIND, type ActivityMethod, type FeedMethod, type LogKind, type NappyMethod, type SleepMethod, type StoolColor, type StoolSize, type StoolTexture } from './labels';
import { track } from '@/features/analytics/usage';

export type BabyLog = {
  id: string;
  child_id: string;
  kind: LogKind;
  at: string;
  ended_at: string | null;
  method: FeedMethod | NappyMethod | SleepMethod | ActivityMethod | null;
  amount_ml: number | null;
  name: string | null;
  dose: string | null;
  note: string | null;
  stool_color: StoolColor | null;
  stool_texture: StoolTexture | null;
  stool_size: StoolSize | null;
  /** 1 while a feed, pumping or activity timer runs. */
  timer: number | null;
  /** When details were added or declined; null while the entry may still offer them. */
  details_at: string | null;
};
export type BabyLogInput = Omit<BabyLog, 'id' | 'timer' | 'details_at'>;

const COLS = 'id, child_id, kind, at, ended_at, method, amount_ml, name, dose, note, stool_color, stool_texture, stool_size, timer, details_at';
/** Leaves out kinds that a newer version of the app may have added on the other phone. */
const LIVE = `deleted_at IS NULL AND kind IN (${Object.keys(KIND).map((k) => `'${k}'`).join(', ')})`;
const RUNNING = `${LIVE} AND ended_at IS NULL AND (kind = 'sleep' OR timer = 1)`;
const FEEDS = `${LIVE} AND kind = 'feed' AND COALESCE(method, '') NOT IN ('pump', 'water')`;
const clean = (s: string | null) => s?.trim() || null;
const tidy = (x: BabyLogInput) => ({ ...x, name: clean(x.name), dose: clean(x.dose), note: clean(x.note) });

const blank = { ended_at: null, method: null, amount_ml: null, name: null, dose: null, note: null, stool_color: null, stool_texture: null, stool_size: null, timer: null, details_at: null };

const now = () => new Date().toISOString();

/** Saves an entry that happens now, and remembers on this phone that details can follow. */
async function saveNow(values: Partial<BabyLog> & { child_id: string; kind: LogKind }): Promise<string> {
  const at = now();
  const id = uuidv7();
  await getDatabase().db.runAsync('INSERT INTO detail_wait (log_id, saved_at) VALUES (?, ?)', [id, at]);
  track('feature_used', { feature: 'baby', action: 'logged' });
  return insertRow('baby_log', await currentHouseholdId(), { ...blank, ...values, at }, id);
}

/** One tap: saves it as happening now. Details can be added later. */
export const logNow = (childId: string, kind: 'feed' | 'nappy' | 'activity', method: FeedMethod | NappyMethod | ActivityMethod): Promise<string> =>
  saveNow({ child_id: childId, kind, method });

/** With the form: the parent has seen every detail, so the app won't ask about it again. */
export async function createLog(input: BabyLogInput): Promise<string> {
  const id = await insertRow('baby_log', await currentHouseholdId(), { ...tidy(input), timer: null, details_at: now() });
  track('feature_used', { feature: 'baby', action: 'logged' });
  return id;
}
export const updateLog = (id: string, input: BabyLogInput) =>
  updateRow('baby_log', id, { ...tidy(input), details_at: now(), ...(input.ended_at ? { timer: null } : {}) });
export const deleteLog = (id: string) => softDeleteRow('baby_log', id);
/** "That's all": the entry is complete as it is. */
export async function closeDetails(ids: string[]): Promise<void> {
  for (const id of ids) await updateRow('baby_log', id, { details_at: now() });
}

export const isRunning = (x: Pick<BabyLog, 'kind' | 'ended_at' | 'timer'>) => !x.ended_at && (x.kind === 'sleep' || x.timer === 1);

async function listRunning(childId: string): Promise<BabyLog[]> {
  return getDatabase().db.getAllAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE child_id = ? AND ${RUNNING} ORDER BY at DESC`, [childId]);
}

export type TimerKind = { kind: 'sleep' | 'feed' | 'activity'; method: FeedMethod | ActivityMethod | null; name?: string | null };
/** Own activities are told apart by their name. */
export const sameTimer = (x: BabyLog, t: TimerKind) => x.kind === t.kind && (t.kind === 'sleep' || (x.method === t.method && (t.method !== 'own' || x.name === (t.name ?? null))));
const isBreast = (m: string | null) => m === 'breast_left' || m === 'breast_right';

/**
 * Starts a timer, whichever phone looks at it. Different things may run side by side; starting the other breast
 * ends the first one. If the same thing already runs (the other parent was quicker), that one is returned.
 */
export async function startTimer(childId: string, t: TimerKind): Promise<{ id: string; started: boolean }> {
  const running = await listRunning(childId);
  const same = running.find((x) => sameTimer(x, t));
  if (same) return { id: same.id, started: false };
  if (isBreast(t.method)) for (const x of running) if (isBreast(x.method)) await stopTimer(x.id);
  const id = await saveNow({ child_id: childId, kind: t.kind, method: t.method, name: t.name ?? null, timer: t.kind === 'sleep' ? null : 1 });
  return { id, started: true };
}
export const stopTimer = (id: string) => updateRow('baby_log', id, { ended_at: now(), timer: null });
/** Undo for stopTimer. */
export const resumeTimer = (x: Pick<BabyLog, 'id' | 'kind'>) => updateRow('baby_log', x.id, { ended_at: null, timer: x.kind === 'sleep' ? null : 1 });
/** Keeps the entry, without a length. */
export const dropTimer = (id: string) => updateRow('baby_log', id, { timer: null });

/** The longest earlier time of this activity, to celebrate a new one. Null when there is none yet. */
export async function longestBefore(x: BabyLog): Promise<number | null> {
  const rows = await getDatabase().db.getAllAsync<{ at: string; ended_at: string }>(
    `SELECT at, ended_at FROM baby_log WHERE child_id = ? AND ${LIVE} AND kind = 'activity' AND method = ? AND COALESCE(name, '') = ? AND ended_at IS NOT NULL AND id <> ?`,
    [x.child_id, x.method, x.name ?? '', x.id]
  );
  return rows.length ? Math.max(...rows.map((r) => Date.parse(r.ended_at) - Date.parse(r.at))) : null;
}

export function useBabyDay(childId: string | undefined) {
  return useQuery(
    ['baby_log'],
    async ({ db }) => {
      if (!childId) return null;
      // One extra day back: a sleep that began yesterday evening still counts towards today.
      const from = parseISODate(addDays(today(), -1)).toISOString();
      const last = (where: string, order = 'at') =>
        db.getFirstAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE child_id = ? AND ${where} ORDER BY ${order} DESC LIMIT 1`, [childId]);
      const [recent, lastFeed, lastBreast, lastNappy, running, lastSleep, own] = await Promise.all([
        db.getAllAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE child_id = ? AND ${LIVE} AND at >= ? ORDER BY at DESC`, [childId, from]),
        last(FEEDS),
        last(`${LIVE} AND kind = 'feed' AND method IN ('breast_left', 'breast_right')`),
        last(`${LIVE} AND kind = 'nappy'`),
        listRunning(childId),
        last(`${LIVE} AND kind = 'sleep' AND ended_at IS NOT NULL`, 'ended_at'),
        last(`${LIVE} AND kind = 'activity' AND method = 'own' AND name IS NOT NULL`),
      ]);
      return { recent, lastFeed, lastBreast, lastNappy, running, sleeping: running.find((x) => x.kind === 'sleep') ?? null, lastSleep, ownName: own?.name ?? null };
    },
    [childId, dayOf(new Date().toISOString())]
  );
}

/** For the reminders: what this phone saved in the last day, not asked about yet, finished and without details. */
export async function listWaiting(at: Date): Promise<{ id: string; savedAt: string }[]> {
  return getDatabase().db.getAllAsync(
    `SELECT id, COALESCE(ended_at, saved_at) AS savedAt FROM baby_log JOIN detail_wait ON log_id = id
     WHERE ${LIVE} AND asked = 0 AND details_at IS NULL AND NOT (ended_at IS NULL AND (kind = 'sleep' OR COALESCE(timer, 0) = 1))
       AND COALESCE(ended_at, saved_at) >= ? ORDER BY savedAt`,
    [new Date(at.getTime() - 86_400_000).toISOString()]
  );
}
export async function markAsked(ids: string[]): Promise<void> {
  const { db } = getDatabase();
  for (const id of ids) await db.runAsync('UPDATE detail_wait SET asked = 1 WHERE log_id = ?', [id]);
}

/** Start of the last feed of every baby. */
export async function lastFeedTimes(): Promise<string[]> {
  const rows = await getDatabase().db.getAllAsync<{ at: string }>(`SELECT MAX(at) AS at FROM baby_log WHERE ${FEEDS} GROUP BY child_id`);
  return rows.map((r) => r.at);
}
/** The last feed of every baby and how it was given. "Log feed now" on a reminder logs the same way. */
export async function lastFeeds(): Promise<{ child_id: string; at: string; method: FeedMethod | null }[]> {
  // SQLite returns the other columns from the row with the MAX.
  return getDatabase().db.getAllAsync(`SELECT child_id, MAX(at) AS at, method FROM baby_log WHERE ${FEEDS} GROUP BY child_id`);
}

/** "Given" on a medicine reminder: the same medicine and dose again, now. Returns the new entry's id. */
export async function giveAgain(id: string): Promise<string | null> {
  const row = await getDatabase().db.getFirstAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE id = ? AND deleted_at IS NULL`, [id]);
  if (!row || row.kind !== 'medicine') return null;
  return createLog({ ...blank, child_id: row.child_id, kind: 'medicine', at: now(), method: row.method, amount_ml: row.amount_ml, name: row.name, dose: row.dose });
}

/** `again`: the same medicine was logged after this one, on either phone. */
export async function medicinesWithReminder(hours: Record<string, number>): Promise<{ id: string; at: string; hours: number; again: boolean }[]> {
  const { db } = getDatabase();
  const out = [];
  for (const id of Object.keys(hours)) {
    const row = await db.getFirstAsync<{ at: string; later: number }>(
      `SELECT at, (SELECT COUNT(*) FROM baby_log b WHERE b.deleted_at IS NULL AND b.kind = 'medicine' AND b.child_id = a.child_id
         AND LOWER(b.name) = LOWER(a.name) AND b.at > a.at) AS later FROM baby_log a WHERE id = ? AND deleted_at IS NULL`,
      [id]
    );
    if (row) out.push({ id, at: row.at, hours: hours[id], again: row.later > 0 });
  }
  return out;
}

/** Entries saved with one tap on this phone in the last two days that may still get details. */
export function useWaitingDetails() {
  return useQuery(['baby_log'], async ({ db }) =>
    db.getAllAsync<BabyLog>(
      `SELECT ${COLS} FROM baby_log WHERE ${LIVE} AND details_at IS NULL AND at >= ? AND id IN (SELECT log_id FROM detail_wait) ORDER BY at DESC`,
      [parseISODate(addDays(today(), -1)).toISOString()]
    )
  );
}

/** Everything logged on the days `from`..`to`, oldest first, plus the evening before (a sleep can run past midnight). */
export function useLogsBetween(childId: string, from: string, to: string) {
  return useQuery(
    ['baby_log'],
    ({ db }) =>
      db.getAllAsync<BabyLog>(`SELECT ${COLS} FROM baby_log WHERE child_id = ? AND ${LIVE} AND at >= ? AND at < ? ORDER BY at`, [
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
            `SELECT ${COLS} FROM baby_log WHERE child_id = ? AND ${LIVE} ${kind ? 'AND kind = ?' : ''} ORDER BY at DESC LIMIT ?`,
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
