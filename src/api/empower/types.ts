import { z } from 'zod';

import type {
  Appointment,
  AppointmentOutcome,
  NewAppointment,
  NewAppointmentOutcome,
} from '@/domain/appointment';
import type { Medication, NewMedication } from '@/domain/medication';
import type { NewQuestionnaire, Questionnaire } from '@/domain/questionnaire';
import type { NewVisit, Visit } from '@/domain/visit';

/**
 * The app's contract with the EmPOWER backend.
 *
 * Screens and hooks only ever talk to this interface, never to `fetch` directly, so the
 * mock and the real HTTP client are interchangeable. The method list reflects what the
 * handoff document needs (sign-in, persistent per-participant storage). Shapes are our
 * best guess until EmPOWER's API documentation is available; adjust them here first.
 */
export interface EmpowerClient {
  /** Current session, or null when signed out. */
  getSession(): Promise<Session | null>;
  signIn(credentials: SignInCredentials): Promise<Session>;
  signOut(): Promise<void>;

  /*
   * There is no update or delete for any record: EmPOWER doesn't let participants change or
   * remove what they saved, so the app offers neither.
   */
  listVisits(): Promise<VisitList>;
  createVisit(visit: NewVisit): Promise<Visit>;

  listMedications(): Promise<MedicationList>;
  createMedication(medication: NewMedication): Promise<Medication>;

  /** Finished questionnaires (intake and check-ins), so Home knows which are still due. */
  listQuestionnaires(): Promise<Questionnaire[]>;
  submitQuestionnaire(questionnaire: NewQuestionnaire): Promise<Questionnaire>;

  /**
   * Appointments the participant added. What happened to an appointment is saved as an
   * outcome record, since the appointment itself can't be changed.
   */
  listAppointments(): Promise<AppointmentList>;
  createAppointment(appointment: NewAppointment): Promise<Appointment>;
  listAppointmentOutcomes(): Promise<AppointmentOutcome[]>;
  recordAppointmentOutcome(outcome: NewAppointmentOutcome): Promise<AppointmentOutcome>;
}

/**
 * The participant's visits. A record the app cannot read (it does not match the saved visit
 * schema) is left out of `visits` and counted in `unreadable`, so Home can say so instead
 * of hiding it silently or refusing to show anything. The record stays on the server.
 */
export type VisitList = {
  visits: Visit[];
  unreadable: number;
};

/** The participant's medications, with unreadable records counted as for visits. */
export type MedicationList = {
  medications: Medication[];
  unreadable: number;
};

/** The participant's appointments, with unreadable records counted as for visits. */
export type AppointmentList = {
  appointments: Appointment[];
  unreadable: number;
};

export const participantSchema = z.object({
  id: z.string().min(1),
  displayName: z.string(),
});

export const sessionSchema = z.object({
  participant: participantSchema,
  /** Opaque token from EmPOWER. Never log it or store it outside secure storage. */
  accessToken: z.string().min(1),
  expiresAt: z.string().optional(),
});

export type Participant = z.infer<typeof participantSchema>;
export type Session = z.infer<typeof sessionSchema>;

/**
 * Placeholder. If EmPOWER uses an OAuth/OpenID Connect redirect, this becomes a
 * redirect flow (expo-auth-session) instead of a username and password.
 */
export type SignInCredentials = {
  username: string;
  password: string;
};

export class EmpowerError extends Error {
  /**
   * @param message Plain-language message, safe to show on screen.
   * @param details For developers: which fields were wrong and how. Never contains the
   *   values themselves, which are participant data.
   */
  constructor(
    message: string,
    readonly status?: number,
    readonly details: readonly string[] = [],
  ) {
    super(message);
    this.name = 'EmpowerError';
  }
}
