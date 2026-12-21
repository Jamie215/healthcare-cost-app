import { createContext, useCallback, useContext, type ReactNode } from 'react';

import type { NewVisit, Visit } from '@/domain/visit';

import { useEmpower } from './empower';
import { useRecordList } from './record-list';

type VisitsState = {
  visits: Visit[];
  /** Saved records the app could not read, left out of `visits` (see VisitList). */
  unreadable: number;
  loading: boolean;
  error: string | null;
  addVisit: (visit: NewVisit) => Promise<Visit>;
  /** Downloads the list again, after it failed to load. */
  reload: () => void;
};

const VisitsContext = createContext<VisitsState | null>(null);

/** Newest visit date first, as EmPOWER lists them. */
const newestFirst = (a: Visit, b: Visit) => b.date.localeCompare(a.date);

/** Loads the participant's visits from EmPOWER and keeps Home in sync after saving. */
export function VisitsProvider({ children }: { children: ReactNode }) {
  const client = useEmpower();
  const load = useCallback(async () => {
    const { visits, unreadable } = await client.listVisits();
    return { records: visits, unreadable };
  }, [client]);
  const { records, unreadable, loading, error, add, reload } = useRecordList(
    load,
    'Could not load your visits',
    newestFirst,
  );

  const addVisit = useCallback(
    async (visit: NewVisit) => {
      const saved = await client.createVisit(visit);
      add(saved);
      return saved;
    },
    [client, add],
  );

  return (
    <VisitsContext.Provider
      value={{ visits: records, unreadable, loading, error, addVisit, reload }}
    >
      {children}
    </VisitsContext.Provider>
  );
}

export function useVisits(): VisitsState {
  const state = useContext(VisitsContext);
  if (!state) throw new Error('useVisits must be used inside <VisitsProvider>');
  return state;
}
