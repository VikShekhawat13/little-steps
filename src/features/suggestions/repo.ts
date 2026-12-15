import Constants from 'expo-constants';

import { getDatabase } from '@/db/client';
import { dbEvents } from '@/db/events';
import { useQuery } from '@/db/useQuery';
import { track } from '@/features/analytics/usage';
import { uuidv7 } from '@/lib/ids';
import { createSerialQueue } from '@/lib/serial';
import { supabase, syncConfigured } from '@/sync/supabase';
import { canSend, isFinal, tidyBody, type SuggestionKind } from './rules';

export type Suggestion = { id: string; at: string; kind: SuggestionKind; body: string; may_contact: number; sent_at: string | null };

const serial = createSerialQueue();

/**
 * Keeps the suggestion on this phone, then sends it. Without internet it waits and goes the next time
 * the app is opened online. Returns whether it has been sent already.
 */
export async function sendSuggestion(kind: SuggestionKind, body: string, mayContact: boolean): Promise<boolean> {
  if (!canSend(body)) throw new Error('Please write a few words first.');
  const id = uuidv7();
  await getDatabase().db.runAsync('INSERT INTO suggestion (id, at, kind, body, may_contact) VALUES (?, ?, ?, ?, ?)', [
    id,
    new Date().toISOString(),
    kind,
    tidyBody(body),
    mayContact ? 1 : 0,
  ]);
  dbEvents.emit('suggestion');
  track('suggestion_sent', { kind });
  await flushSuggestions();
  const row = await getDatabase().db.getFirstAsync<{ sent_at: string | null }>('SELECT sent_at FROM suggestion WHERE id = ?', [id]);
  return !!row?.sent_at;
}

/** Sends what is waiting. Stops at the first network problem; a suggestion the server refuses for good is dropped. */
export function flushSuggestions(): Promise<void> {
  if (!syncConfigured) return Promise.resolve();
  return serial(async () => {
    const { db } = getDatabase();
    const waiting = await db.getAllAsync<Suggestion>('SELECT * FROM suggestion WHERE sent_at IS NULL ORDER BY at');
    for (const s of waiting) {
      const { error } = await supabase().rpc('send_suggestion', {
        p_kind: s.kind,
        p_body: s.body,
        p_may_contact: s.may_contact === 1,
        p_version: Constants.expoConfig?.version ?? null,
      });
      if (error && !isFinal(error.message)) return;
      if (error) await db.runAsync('DELETE FROM suggestion WHERE id = ?', [s.id]);
      else await db.runAsync('UPDATE suggestion SET sent_at = ? WHERE id = ?', [new Date().toISOString(), s.id]);
      dbEvents.emit('suggestion');
    }
  }).catch(() => undefined);
}

export function useSuggestions() {
  return useQuery(['suggestion'], ({ db }) => db.getAllAsync<Suggestion>('SELECT * FROM suggestion ORDER BY at DESC LIMIT 50'));
}
