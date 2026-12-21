import { createContext, useCallback, useContext, type ReactNode } from 'react';

import type { Medication, NewMedication } from '@/domain/medication';

import { useEmpower } from './empower';
import { useRecordList } from './record-list';

type MedicationsState = {
  medications: Medication[];
  /** Saved records the app could not read, left out of `medications`. */
  unreadable: number;
  loading: boolean;
  error: string | null;
  addMedication: (medication: NewMedication) => Promise<Medication>;
  /** Downloads the list again, after it failed to load. */
  reload: () => void;
};

const MedicationsContext = createContext<MedicationsState | null>(null);

/** Loads the participant's medications from EmPOWER and keeps the lists in sync after saving. */
export function MedicationsProvider({ children }: { children: ReactNode }) {
  const client = useEmpower();
  const load = useCallback(async () => {
    const { medications, unreadable } = await client.listMedications();
    return { records: medications, unreadable };
  }, [client]);
  // Newest first: a new medication goes to the top of the list.
  const { records, unreadable, loading, error, add, reload } = useRecordList(
    load,
    'Could not load your medications',
  );

  const addMedication = useCallback(
    async (medication: NewMedication) => {
      const saved = await client.createMedication(medication);
      add(saved);
      return saved;
    },
    [client, add],
  );

  return (
    <MedicationsContext.Provider
      value={{ medications: records, unreadable, loading, error, addMedication, reload }}
    >
      {children}
    </MedicationsContext.Provider>
  );
}

export function useMedications(): MedicationsState {
  const state = useContext(MedicationsContext);
  if (!state) throw new Error('useMedications must be used inside <MedicationsProvider>');
  return state;
}
