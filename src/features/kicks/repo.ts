import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { getActivePregnancy, getHousehold } from '@/features/household/repo';
import { listEventsBetween, startOfLocalDayIso } from '@/features/observations/repo';
import { addDays, today } from '@/lib/dates';
import type { Intensity, MovementType, Position } from './labels';
import { addedTimes, idleEnd, type IdleEnd } from './stats';
import { track } from '@/features/analytics/usage';

export type KickSession = {
  id: string;
  household_id: string;
  pregnancy_id: string;
  started_at: string;
  ended_at: string | null;
  paused_at: string | null;
  paused_ms: number;
  intensity: Intensity | null;
  position: Position | null;
  note: string | null;
  /** Movements added afterwards, without an exact time. */
  added_count: number;
  updated_at: string;
  /** The phone that last changed it. */
  device_id: string;
};

export type Movement = {
  id: string;
  session_id: string | null;
  at: string;
  type: MovementType | null;
  intensity: Intensity | null;
  position: Position | null;
  note: string | null;
};

const TABLES = ['kick_session', 'movement_event'];
const iso = () => new Date().toISOString();
const clean = (s: string | null | undefined) => {
  const t = (s ?? '').trim();
  return t.length ? t.slice(0, 280) : null;
};

async function currentPregnancy() {
  const [household, pregnancy] = await Promise.all([getHousehold(), getActivePregnancy()]);
  if (!household || !pregnancy) throw new Error('Set up your family first.');
  return { householdId: household.id, pregnancyId: pregnancy.id };
}

// ---------- reads ----------

export async function getActiveSession(): Promise<KickSession | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<KickSession>(
    'SELECT * FROM kick_session WHERE deleted_at IS NULL AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1'
  );
}

export async function getSession(id: string): Promise<KickSession | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<KickSession>('SELECT * FROM kick_session WHERE id = ? AND deleted_at IS NULL', [id]);
}

export async function getSessionMovements(sessionId: string): Promise<Movement[]> {
  const { db } = getDatabase();
  return db.getAllAsync<Movement>(
    'SELECT * FROM movement_event WHERE session_id = ? AND deleted_at IS NULL ORDER BY at',
    [sessionId]
  );
}

export type SessionSummary = KickSession & { movement_count: number; movement_times: string };

/** Finished sessions, newest first, with their movement counts. */
export async function listSessions(limit = 50, sinceIso?: string): Promise<SessionSummary[]> {
  const { db } = getDatabase();
  return db.getAllAsync<SessionSummary>(
    `SELECT s.*, COUNT(m.id) + s.added_count AS movement_count, COALESCE(GROUP_CONCAT(m.at), '') AS movement_times
     FROM kick_session s
     LEFT JOIN movement_event m ON m.session_id = s.id AND m.deleted_at IS NULL
     WHERE s.deleted_at IS NULL AND s.ended_at IS NOT NULL ${sinceIso ? 'AND s.started_at >= ?' : ''}
     GROUP BY s.id
     ORDER BY s.started_at DESC
     LIMIT ?`,
    sinceIso ? [sinceIso, limit] : [limit]
  );
}

/** Single movements logged outside a session, newest first. */
export async function listQuickLogs(limit = 20): Promise<Movement[]> {
  const { db } = getDatabase();
  return db.getAllAsync<Movement>(
    'SELECT * FROM movement_event WHERE session_id IS NULL AND deleted_at IS NULL ORDER BY at DESC LIMIT ?',
    [limit]
  );
}

export async function getMovement(id: string): Promise<Movement | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<Movement>('SELECT * FROM movement_event WHERE id = ? AND deleted_at IS NULL', [id]);
}

/** Every movement (sessions and quick logs) from the start of `fromDay` up to now. */
export async function listMovementsSince(fromDay: string): Promise<Movement[]> {
  return listEventsBetween<Movement>('movement_event', 'at', startOfLocalDayIso(fromDay), '9999');
}

/**
 * Times of every movement since `fromDay`, for counts and the time-of-day grid. Movements that were added
 * afterwards are spread over their session; those times are only for counting and are never shown as taps.
 */
export async function listMovementTimesSince(fromDay: string): Promise<string[]> {
  const from = startOfLocalDayIso(fromDay);
  const { db } = getDatabase();
  const [taps, sessions] = await Promise.all([
    listMovementsSince(fromDay),
    db.getAllAsync<Pick<KickSession, 'started_at' | 'ended_at' | 'added_count'>>(
      'SELECT started_at, ended_at, added_count FROM kick_session WHERE deleted_at IS NULL AND added_count > 0 AND COALESCE(ended_at, started_at) >= ?',
      [from]
    ),
  ]);
  return [...taps.map((m) => m.at), ...sessions.flatMap(addedTimes).filter((t) => t >= from)].sort();
}

// ---------- writes ----------

/** Returns the running session, or starts a new one. */
export async function startOrResumeSession(): Promise<string> {
  const active = await getActiveSession();
  if (active) return active.id;
  const { householdId, pregnancyId } = await currentPregnancy();
  track('feature_used', { feature: 'kicks', action: 'started' });
  return insertRow('kick_session', householdId, {
    pregnancy_id: pregnancyId,
    started_at: iso(),
    ended_at: null,
    paused_at: null,
    paused_ms: 0,
    intensity: null,
    position: null,
    note: null,
  });
}

export async function pauseSession(s: KickSession) {
  if (s.paused_at || s.ended_at) return;
  await updateRow('kick_session', s.id, { paused_at: iso() });
}

export async function resumeSession(s: KickSession) {
  if (!s.paused_at) return;
  const paused = Math.max(0, Date.now() - Date.parse(s.paused_at));
  await updateRow('kick_session', s.id, { paused_at: null, paused_ms: s.paused_ms + paused });
}

export async function finishSession(s: KickSession) {
  const now = Date.now();
  const extra = s.paused_at ? Math.max(0, now - Date.parse(s.paused_at)) : 0;
  await updateRow('kick_session', s.id, {
    ended_at: new Date(now).toISOString(),
    paused_at: null,
    paused_ms: s.paused_ms + extra,
  });
  track('feature_used', { feature: 'kicks', action: 'finished' });
}

/**
 * Closes a session nobody is using: it ends at the last thing that happened in it, so the empty time after it
 * never counts. Without any movement it is only paused: the parent decides whether to keep it.
 */
export async function closeIdleSession(limitMs: number): Promise<{ id: string; what: IdleEnd['what'] } | null> {
  const s = await getActiveSession();
  if (!s) return null;
  const movements = await getSessionMovements(s.id);
  const end = idleEnd(s, movements.map((m) => m.at), Date.now(), limitMs, s.device_id === getDatabase().deviceId);
  if (!end) return null;
  if (end.what === 'pause') await updateRow('kick_session', s.id, { paused_at: end.at });
  else await updateRow('kick_session', s.id, { ended_at: end.at, paused_at: null });
  return { id: s.id, what: end.what };
}

/** "I'm still counting": the quiet time starts again. */
export const keepSession = (id: string) => updateRow('kick_session', id, {});

/** Goes on with a session that ended. The time in between is not counted. Not while another one runs. */
export async function continueSession(s: KickSession): Promise<boolean> {
  if (!s.ended_at || (await getActiveSession())) return false;
  const gap = Math.max(0, Date.now() - Date.parse(s.ended_at));
  await updateRow('kick_session', s.id, { ended_at: null, paused_at: null, paused_ms: s.paused_ms + gap });
  return true;
}

export type SessionInput = {
  startedAt: string;
  lengthMs: number;
  addedCount: number;
  intensity: Intensity | null;
  position: Position | null;
  note: string | null;
};
const sessionFields = (x: SessionInput) => ({
  started_at: x.startedAt,
  ended_at: new Date(Date.parse(x.startedAt) + x.lengthMs).toISOString(),
  added_count: x.addedCount,
  intensity: x.intensity,
  position: x.position,
  note: clean(x.note),
});

/** A session counted without the app. */
export async function createPastSession(x: SessionInput): Promise<string> {
  const { householdId, pregnancyId } = await currentPregnancy();
  const id = await insertRow('kick_session', householdId, { pregnancy_id: pregnancyId, paused_at: null, paused_ms: 0, ...sessionFields(x) });
  track('feature_used', { feature: 'kicks', action: 'past_added' });
  return id;
}

/** Corrects a finished session. When its start moves, the movements tapped in it move along. */
export async function updateSession(s: KickSession, x: SessionInput) {
  const shift = Date.parse(x.startedAt) - Date.parse(s.started_at);
  if (shift) {
    for (const m of await getSessionMovements(s.id)) {
      await updateRow('movement_event', m.id, { at: new Date(Date.parse(m.at) + shift).toISOString() });
    }
  }
  await updateRow('kick_session', s.id, sessionFields(x));
}

export async function updateSessionDetails(
  id: string,
  details: { intensity: Intensity | null; position: Position | null; note: string | null }
) {
  await updateRow('kick_session', id, {
    intensity: details.intensity,
    position: details.position,
    note: clean(details.note),
  });
}

/** Removes a session and the movements counted in it. */
export async function deleteSession(id: string) {
  for (const m of await getSessionMovements(id)) await softDeleteRow('movement_event', m.id);
  await softDeleteRow('kick_session', id);
}

export async function logMovement(input: {
  sessionId?: string | null;
  at?: string;
  type?: MovementType | null;
  intensity?: Intensity | null;
  position?: Position | null;
  note?: string | null;
}): Promise<string> {
  const { householdId, pregnancyId } = await currentPregnancy();
  return insertRow('movement_event', householdId, {
    pregnancy_id: pregnancyId,
    session_id: input.sessionId ?? null,
    at: input.at ?? iso(),
    type: input.type ?? null,
    intensity: input.intensity ?? null,
    position: input.position ?? null,
    note: clean(input.note),
  });
}

/** Removes the most recent movement in a session. Returns false when there was nothing to undo. */
export async function undoLastMovement(sessionId: string): Promise<boolean> {
  const { db } = getDatabase();
  const last = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM movement_event WHERE session_id = ? AND deleted_at IS NULL ORDER BY at DESC, id DESC LIMIT 1',
    [sessionId]
  );
  if (!last) return false;
  await softDeleteRow('movement_event', last.id);
  return true;
}

export async function updateMovement(
  id: string,
  patch: { at: string; type: MovementType | null; intensity: Intensity | null; position: Position | null; note: string | null }
) {
  await updateRow('movement_event', id, { ...patch, note: clean(patch.note) });
}

export async function deleteMovement(id: string) {
  await softDeleteRow('movement_event', id);
}

// ---------- hooks ----------

export function useActiveSession() {
  return useQuery(TABLES, async () => {
    const session = await getActiveSession();
    const movements = session ? await getSessionMovements(session.id) : [];
    return { session, movements };
  });
}

export function useSessionDetail(id: string) {
  return useQuery(
    TABLES,
    async () => {
      const session = await getSession(id);
      const movements = session ? await getSessionMovements(id) : [];
      return { session, movements };
    },
    [id]
  );
}

/** What the Pregnancy tab shows about kicks: the running session, this week's movements and recent history. */
export function useKickOverview() {
  const day = today();
  return useQuery(
    TABLES,
    async () => {
      const from = addDays(day, -6);
      const [active, weekTimes, sessions, quickLogs] = await Promise.all([
        getActiveSession(),
        listMovementTimesSince(from),
        listSessions(20),
        listQuickLogs(10),
      ]);
      return { active, weekTimes, sessions, quickLogs };
    },
    [day]
  );
}

/** Times of every movement since a day, for pregnancy trends. */
export function useMovementTimes(fromDay: string) {
  return useQuery(TABLES, () => listMovementTimesSince(fromDay), [fromDay]);
}

export function useKickHistory() {
  return useQuery(TABLES, async () => {
    const [sessions, quickLogs] = await Promise.all([listSessions(500), listQuickLogs(500)]);
    return { sessions, quickLogs };
  });
}

/** Small summary for the Today screen. */
export function useKicksToday() {
  const day = today();
  return useQuery(
    TABLES,
    async () => {
      const [active, times] = await Promise.all([getActiveSession(), listMovementTimesSince(day)]);
      return { active, count: times.length, lastAt: times[times.length - 1] ?? null };
    },
    [day]
  );
}
