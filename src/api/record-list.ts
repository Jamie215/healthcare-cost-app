import { useCallback, useEffect, useState } from 'react';

/** A list from EmPOWER, with how many saved records couldn't be read (see VisitList). */
export type Loaded<T> = { records: T[]; unreadable: number };

export type RecordListState<T> = Loaded<T> & {
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

/**
 * Loads a list once, and again on `refresh()` (after saving). Shared by visits and
 * medications so both handle loading and errors the same way. `load` must be stable
 * (wrapped in useCallback), or the list would reload on every render.
 */
export function useRecordList<T>(
  load: () => Promise<Loaded<T>>,
  failMessage: string,
): RecordListState<T> {
  const [list, setList] = useState<Loaded<T>>({ records: [], unreadable: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setList(await load());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : failMessage);
    } finally {
      setLoading(false);
    }
  }, [load, failMessage]);

  // Initial load. State is only set from the promise callbacks, after an unmount check.
  useEffect(() => {
    let active = true;
    load()
      .then((loaded) => {
        if (!active) return;
        setList(loaded);
        setError(null);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : failMessage);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, failMessage]);

  return { ...list, loading, error, refresh };
}
