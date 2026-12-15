import { getDatabase } from '@/db/client';
import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { currentHouseholdId, getActivePregnancy } from '@/features/household/repo';
import { track } from '@/features/analytics/usage';

export type Contraction = { id: string; started_at: string; ended_at: string | null; note: string | null };

const iso = () => new Date().toISOString();

async function listContractions(limit = 300): Promise<Contraction[]> {
  const { db } = getDatabase();
  return db.getAllAsync<Contraction>(
    'SELECT id, started_at, ended_at, note FROM contraction WHERE deleted_at IS NULL ORDER BY started_at DESC, id DESC LIMIT ?',
    [limit]
  );
}

export async function getRunningContraction(): Promise<Contraction | null> {
  const { db } = getDatabase();
  return db.getFirstAsync<Contraction>(
    'SELECT id, started_at, ended_at, note FROM contraction WHERE deleted_at IS NULL AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1'
  );
}

/** One button: starts a contraction, or ends the one that is running (whichever phone started it). */
export async function toggleContraction(): Promise<'started' | 'ended'> {
  const running = await getRunningContraction();
  if (running) {
    await updateRow('contraction', running.id, { ended_at: iso() });
    return 'ended';
  }
  const pregnancy = await getActivePregnancy();
  if (!pregnancy) throw new Error('Set up your family first.');
  await insertRow('contraction', await currentHouseholdId(), {
    pregnancy_id: pregnancy.id,
    started_at: iso(),
    ended_at: null,
    note: null,
  });
  track('feature_used', { feature: 'contractions', action: 'timed' });
  return 'started';
}

export const deleteContraction = (id: string) => softDeleteRow('contraction', id);

export function useContractions() {
  return useQuery(['contraction'], () => listContractions());
}
