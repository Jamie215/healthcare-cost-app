import { createContext, useCallback, useContext, type ReactNode } from 'react';

import type {
  Appointment,
  AppointmentOutcome,
  NewAppointment,
  NewAppointmentOutcome,
} from '@/domain/appointment';

import { useEmpower } from './empower';
import { useRecordList } from './record-list';

type AppointmentsState = {
  appointments: Appointment[];
  /** What happened to each appointment: the latest one per appointment is its status. */
  outcomes: AppointmentOutcome[];
  /** Saved appointments the app could not read (see AppointmentList). */
  unreadable: number;
  loading: boolean;
  error: string | null;
  addAppointment: (appointment: NewAppointment) => Promise<Appointment>;
  recordOutcome: (outcome: NewAppointmentOutcome) => Promise<AppointmentOutcome>;
  /** Downloads whichever list failed to load (appointments or outcomes) again. */
  reload: () => void;
};

const AppointmentsContext = createContext<AppointmentsState | null>(null);

/**
 * Loads the participant's appointments, and what happened to each, from EmPOWER. Nothing is
 * ever changed or deleted: moving an appointment saves a "moved" outcome and a new one.
 */
export function AppointmentsProvider({ children }: { children: ReactNode }) {
  const client = useEmpower();
  const loadAppointments = useCallback(async () => {
    const { appointments, unreadable } = await client.listAppointments();
    return { records: appointments, unreadable };
  }, [client]);
  const loadOutcomes = useCallback(async () => {
    const records = await client.listAppointmentOutcomes();
    return { records, unreadable: 0 };
  }, [client]);
  const appointments = useRecordList(loadAppointments, 'Could not load your appointments');
  const outcomes = useRecordList(loadOutcomes, 'Could not load your appointments');
  const addAppointmentRecord = appointments.add;
  const addOutcomeRecord = outcomes.add;
  const appointmentsError = appointments.error;
  const outcomesError = outcomes.error;
  const reloadAppointments = appointments.reload;
  const reloadOutcomes = outcomes.reload;
  const reload = useCallback(() => {
    if (appointmentsError) reloadAppointments();
    if (outcomesError) reloadOutcomes();
  }, [appointmentsError, outcomesError, reloadAppointments, reloadOutcomes]);

  const addAppointment = useCallback(
    async (appointment: NewAppointment) => {
      const saved = await client.createAppointment(appointment);
      addAppointmentRecord(saved);
      return saved;
    },
    [client, addAppointmentRecord],
  );
  const recordOutcome = useCallback(
    async (outcome: NewAppointmentOutcome) => {
      const saved = await client.recordAppointmentOutcome(outcome);
      addOutcomeRecord(saved);
      return saved;
    },
    [client, addOutcomeRecord],
  );

  return (
    <AppointmentsContext.Provider
      value={{
        appointments: appointments.records,
        outcomes: outcomes.records,
        unreadable: appointments.unreadable,
        loading: appointments.loading || outcomes.loading,
        error: appointments.error ?? outcomes.error,
        addAppointment,
        recordOutcome,
        reload,
      }}
    >
      {children}
    </AppointmentsContext.Provider>
  );
}

export function useAppointments(): AppointmentsState {
  const state = useContext(AppointmentsContext);
  if (!state) throw new Error('useAppointments must be used inside <AppointmentsProvider>');
  return state;
}
