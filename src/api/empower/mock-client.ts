import type {
  Appointment,
  AppointmentOutcome,
  NewAppointment,
  NewAppointmentOutcome,
} from '@/domain/appointment';
import type { Medication, NewMedication } from '@/domain/medication';
import type { NewQuestionnaire, Questionnaire } from '@/domain/questionnaire';
import type { NewVisit, Visit } from '@/domain/visit';

import { EmpowerError, type EmpowerClient, type Session, type SignInCredentials } from './types';

// A fictional participant. Alex is the name the prototype's Home greets.
const DEMO_SESSION: Session = {
  participant: { id: 'demo-participant', displayName: 'Alex' },
  accessToken: 'mock-token',
};

type Options = {
  /** Start signed in, so the prototype opens straight to Home. Defaults to true. */
  signedIn?: boolean;
  visits?: Visit[];
  medications?: Medication[];
  questionnaires?: Questionnaire[];
  appointments?: Appointment[];
  appointmentOutcomes?: AppointmentOutcome[];
  /** Artificial delay in ms, to exercise loading states. */
  latency?: number;
};

/** Controls for reviewers, offered by the mock only. The real EmPOWER client has none. */
export type DemoControls = {
  /**
   * Pretends this many days have passed since the questionnaires were sent, by moving their
   * saved dates back. Lets a reviewer reach the next check-in without waiting for it.
   */
  skipAhead: (days: number) => Promise<void>;
};

export type MockEmpowerClient = EmpowerClient & { demo: DemoControls };

/** The demo controls, when the app runs on the mock; undefined on the real EmPOWER. */
export function demoControls(client: EmpowerClient): DemoControls | undefined {
  return 'demo' in client ? (client as MockEmpowerClient).demo : undefined;
}

/**
 * In-memory EmPOWER stand-in. Like the prototype, data lasts only for the session:
 * nothing is sent anywhere. Use fictional information only.
 */
export function createMockEmpowerClient(options: Options = {}): MockEmpowerClient {
  let session: Session | null = options.signedIn === false ? null : DEMO_SESSION;
  let visits: Visit[] = [...(options.visits ?? [])];
  let medications: Medication[] = [...(options.medications ?? [])];
  let questionnaires: Questionnaire[] = [...(options.questionnaires ?? [])];
  let appointments: Appointment[] = [...(options.appointments ?? [])];
  let outcomes: AppointmentOutcome[] = [...(options.appointmentOutcomes ?? [])];
  let nextId =
    visits.length +
    medications.length +
    questionnaires.length +
    appointments.length +
    outcomes.length +
    1;
  const wait = () =>
    options.latency ? new Promise((r) => setTimeout(r, options.latency)) : Promise.resolve();

  const requireSession = () => {
    if (!session) throw new EmpowerError('Not signed in', 401);
  };

  return {
    async getSession() {
      await wait();
      return session;
    },
    async signIn({ username, password }: SignInCredentials) {
      await wait();
      if (!username || !password) throw new EmpowerError('Enter your username and password', 400);
      session = {
        ...DEMO_SESSION,
        participant: { ...DEMO_SESSION.participant, displayName: username },
      };
      return session;
    },
    async signOut() {
      await wait();
      session = null;
    },
    async listVisits() {
      await wait();
      requireSession();
      // The mock only holds records it created, so none are unreadable.
      return { visits: [...visits].sort((a, b) => b.date.localeCompare(a.date)), unreadable: 0 };
    },
    async createVisit(visit: NewVisit) {
      await wait();
      requireSession();
      const saved: Visit = {
        ...visit,
        id: `visit-${nextId++}`,
        createdAt: new Date().toISOString(),
      };
      visits = [...visits, saved];
      return saved;
    },
    async deleteVisit(id: string) {
      await wait();
      requireSession();
      visits = visits.filter((v) => v.id !== id);
    },
    async listMedications() {
      await wait();
      requireSession();
      // Newest first, like a list of what was just added.
      return {
        medications: [...medications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        unreadable: 0,
      };
    },
    async createMedication(medication: NewMedication) {
      await wait();
      requireSession();
      const saved: Medication = {
        ...medication,
        id: `medication-${nextId++}`,
        createdAt: new Date().toISOString(),
      };
      medications = [...medications, saved];
      return saved;
    },
    async deleteMedication(id: string) {
      await wait();
      requireSession();
      medications = medications.filter((m) => m.id !== id);
    },
    async listQuestionnaires() {
      await wait();
      requireSession();
      return [...questionnaires];
    },
    async submitQuestionnaire(questionnaire: NewQuestionnaire) {
      await wait();
      requireSession();
      const saved: Questionnaire = {
        ...questionnaire,
        id: `questionnaire-${nextId++}`,
        submittedAt: new Date().toISOString(),
      };
      questionnaires = [...questionnaires, saved];
      return saved;
    },
    async listAppointments() {
      await wait();
      requireSession();
      return { appointments: [...appointments], unreadable: 0 };
    },
    async createAppointment(appointment: NewAppointment) {
      await wait();
      requireSession();
      const saved: Appointment = {
        ...appointment,
        id: `appointment-${nextId++}`,
        createdAt: new Date().toISOString(),
      };
      appointments = [...appointments, saved];
      return saved;
    },
    async listAppointmentOutcomes() {
      await wait();
      requireSession();
      return [...outcomes];
    },
    async recordAppointmentOutcome(outcome: NewAppointmentOutcome) {
      await wait();
      requireSession();
      const saved: AppointmentOutcome = {
        ...outcome,
        id: `outcome-${nextId++}`,
        createdAt: new Date().toISOString(),
      };
      outcomes = [...outcomes, saved];
      return saved;
    },
    demo: {
      async skipAhead(days: number) {
        const shift = days * 24 * 60 * 60 * 1000;
        questionnaires = questionnaires.map((q) => ({
          ...q,
          submittedAt: new Date(Date.parse(q.submittedAt) - shift).toISOString(),
        }));
      },
    },
  };
}
