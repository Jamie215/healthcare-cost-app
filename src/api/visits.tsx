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
  refresh: () => Promise<void>;
  addVisit: (visit: NewVisit) => Promise<Visit>;
};

const VisitsContext = createContext<VisitsState | null>(null);

/** Loads the participant's visits from EmPOWER and keeps Home in sync after saving. */
export function VisitsProvider({ children }: { children: ReactNode }) {
  const client = useEmpower();
  const load = useCallback(async () => {
    const { visits, unreadable } = await client.listVisits();
    return { records: visits, unreadable };
  }, [client]);
  const { records, unreadable, loading, error, refresh } = useRecordList(
    load,
    'Could not load your visits',
  );

  const addVisit = useCallback(
    async (visit: NewVisit) => {
      const saved = await client.createVisit(visit);
      await refresh();
      return saved;
    },
    [client, refresh],
  );

  return (
    <VisitsContext.Provider
      value={{ visits: records, unreadable, loading, error, refresh, addVisit }}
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
