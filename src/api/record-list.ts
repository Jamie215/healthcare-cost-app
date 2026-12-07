import { useCallback, useEffect, useState } from 'react';

/** A list from EmPOWER, with how many saved records couldn't be read (see VisitList). */
export type Loaded<T> = { records: T[]; unreadable: number };

/**
 * Loads a list from EmPOWER once, when the app starts, and keeps it up to date as the
 * participant saves: `add` puts the record EmPOWER sent back into the list, so saving costs one
 * request, not a second one to download the whole list again. Shared by visits, medications
 * and questionnaires so they handle loading and errors the same way.
 *
 * `load` and `order` must be stable (defined outside the component or wrapped in useCallback),
 * or the list would reload on every render. Without `order`, new records go first.
 */
export function useRecordList<T>(
  load: () => Promise<Loaded<T>>,
  failMessage: string,
  order?: (a: T, b: T) => number,
) {
  const [list, setList] = useState<Loaded<T>>({ records: [], unreadable: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Bumped by `reload`, to download the list again.
  const [version, setVersion] = useState(0);

  // State is only set from the promise callbacks, after an unmount check.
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
  }, [load, failMessage, version]);

  const add = useCallback(
    (record: T) =>
      setList((l) => {
        const records = [record, ...l.records];
        return { ...l, records: order ? records.sort(order) : records };
      }),
    [order],
  );

  /** Downloads the list again, for when it changed outside the app (as the demo controls do). */
  const reload = useCallback(() => {
    setLoading(true);
    setVersion((v) => v + 1);
  }, []);

  return { ...list, loading, error, add, reload };
}
