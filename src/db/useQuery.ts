import { useEffect, useRef, useState } from 'react';

import { getDatabase, type Database } from './client';
import { dbEvents } from './events';

/**
 * Runs `query` and re-runs it whenever one of `tables` changes.
 * `deps` lists values the query uses (compared by JSON value).
 */
export function useQuery<T>(
  tables: string[],
  query: (d: Database) => Promise<T>,
  deps: unknown[] = []
): { data: T | undefined; loading: boolean; refresh: () => void } {
  const [state, setState] = useState<{ data: T | undefined; loading: boolean }>({ data: undefined, loading: true });
  const [version, setVersion] = useState(0);
  const queryRef = useRef(query);
  const tableKey = tables.join(',');
  const depKey = JSON.stringify(deps);

  useEffect(() => {
    queryRef.current = query;
  });

  useEffect(() => {
    const watched = new Set(tableKey.split(','));
    return dbEvents.subscribe((changed) => {
      for (const t of changed) {
        if (watched.has(t)) {
          setVersion((v) => v + 1);
          return;
        }
      }
    });
  }, [tableKey]);

  useEffect(() => {
    let cancelled = false;
    queryRef
      .current(getDatabase())
      .then((data) => {
        if (!cancelled) setState({ data, loading: false });
      })
      .catch((e) => {
        console.warn('[db] query failed', e);
        if (!cancelled) setState((s) => ({ ...s, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [version, depKey]);

  return { data: state.data, loading: state.loading, refresh: () => setVersion((v) => v + 1) };
}
