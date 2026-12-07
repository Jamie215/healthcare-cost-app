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
  /** Artificial delay in ms, to exercise loading states. */
  latency?: number;
};

/**
 * In-memory EmPOWER stand-in. Like the prototype, data lasts only for the session:
 * nothing is sent anywhere. Use fictional information only.
 */
export function createMockEmpowerClient(options: Options = {}): EmpowerClient {
  let session: Session | null = options.signedIn === false ? null : DEMO_SESSION;
  let visits: Visit[] = [...(options.visits ?? [])];
  let medications: Medication[] = [...(options.medications ?? [])];
  let questionnaires: Questionnaire[] = [...(options.questionnaires ?? [])];
  let nextId = visits.length + medications.length + questionnaires.length + 1;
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
  };
}
