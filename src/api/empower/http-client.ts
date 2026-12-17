import type { z } from 'zod';

import {
  appointmentOutcomeSchema,
  appointmentSchema,
  type Appointment,
  type AppointmentOutcome,
  type NewAppointment,
  type NewAppointmentOutcome,
} from '@/domain/appointment';
import { medicationSchema, type Medication, type NewMedication } from '@/domain/medication';
import {
  questionnaireSchema,
  type NewQuestionnaire,
  type Questionnaire,
} from '@/domain/questionnaire';
import { visitSchema, type NewVisit } from '@/domain/visit';

import {
  EmpowerError,
  sessionSchema,
  type AppointmentList,
  type EmpowerClient,
  type MedicationList,
  type Session,
  type SignInCredentials,
  type VisitList,
} from './types';

const UNREADABLE_REPLY =
  "EmPOWER sent a reply this app doesn't understand. Please try again later.";
const TOO_SLOW = 'EmPOWER took too long to respond. Check your internet connection and try again.';
const UNREACHABLE = "Couldn't reach EmPOWER. Check your internet connection and try again.";

/**
 * Describes what was wrong for developers: the field and the problem, never the value,
 * which is participant data. For example "expenses.0.amountCents: Invalid input: ...".
 */
function describeIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.join('.') || '(whole reply)'}: ${i.message}`);
}

/** Checks a reply against its schema, so the rest of the app can trust the types. */
function check<S extends z.ZodType>(schema: S, data: unknown, message = UNREADABLE_REPLY) {
  const r = schema.safeParse(data);
  if (!r.success) throw new EmpowerError(message, undefined, describeIssues(r.error));
  return r.data as z.output<S>;
}

/**
 * Checks each record of a list on its own, so one unreadable record does not hide the others.
 * Unreadable ones are counted, and described for developers (fields only, never values).
 */
function checkList<S extends z.ZodType>(schema: S, reply: unknown, what: string) {
  if (!Array.isArray(reply)) {
    throw new EmpowerError(UNREADABLE_REPLY, undefined, ['(whole reply): expected a list']);
  }
  const records: z.output<S>[] = [];
  let unreadable = 0;
  for (const record of reply) {
    const r = schema.safeParse(record);
    if (r.success) {
      records.push(r.data as z.output<S>);
    } else {
      unreadable++;
      if (__DEV__) console.warn(`Skipped an unreadable ${what}:`, describeIssues(r.error));
    }
  }
  return { records, unreadable };
}

/**
 * Skeleton for the real EmPOWER client. Endpoint paths below are placeholders until
 * EmPOWER's API documentation is available. Tokens should move to expo-secure-store
 * once the sign-in flow is known.
 *
 * Every reply is checked against the schemas in `src/domain/` (visit, medication,
 * questionnaire and appointment) and `./types` before the app uses it. If EmPOWER's format turns out to differ (other field names,
 * null instead of a missing field), convert it here, in one place, before checking.
 */
export function createHttpEmpowerClient(
  baseUrl: string,
  {
    /** Give up on a request (including reading its reply) after this long. */
    timeoutMs = 15_000,
  }: { timeoutMs?: number } = {},
): EmpowerClient {
  let session: Session | null = null;
  // Join by hand: `new URL('/visits', 'https://host/api/v1')` would drop `/api/v1`, because
  // a path starting with `/` replaces everything after the host.
  const root = baseUrl.replace(/\/+$/, '');

  /**
   * Sends a request and returns the reply body, unchecked (`unknown`) until a schema says so.
   * Gives up after `timeoutMs`, so a weak connection shows a message instead of an endless
   * spinner. AbortController is the standard way to cancel a fetch.
   */
  async function send(path: string, init: RequestInit = {}): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    // Merge through a Headers object: spreading `init.headers` loses them when they are a
    // Headers object or a list of pairs, which fetch also accepts. Headers the caller sets win.
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (session && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${session.accessToken}`);
    }
    try {
      const res = await fetch(`${root}${path}`, {
        ...init,
        signal: controller.signal,
        headers,
      });
      if (!res.ok) throw new EmpowerError(`EmPOWER request failed: ${res.status}`, res.status);
      if (res.status === 204) return undefined;
      try {
        return await res.json();
      } catch (e) {
        if (controller.signal.aborted) throw e; // timed out while reading: handled below
        throw new EmpowerError(UNREADABLE_REPLY, res.status, ['reply is not valid JSON']);
      }
    } catch (e) {
      if (e instanceof EmpowerError) throw e;
      // Anything else from fetch is the connection: cancelled by our timer, or no network.
      throw new EmpowerError(controller.signal.aborted ? TOO_SLOW : UNREACHABLE, undefined, [
        String(e),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async getSession() {
      return session;
    },
    async signIn(credentials: SignInCredentials) {
      const reply = await send('/auth/sign-in', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });
      session = check(sessionSchema, reply);
      return session;
    },
    async signOut() {
      session = null;
    },
    async listVisits(): Promise<VisitList> {
      const { records, unreadable } = checkList(visitSchema, await send('/visits'), 'visit');
      return { visits: records, unreadable };
    },
    async createVisit(visit: NewVisit) {
      const reply = await send('/visits', { method: 'POST', body: JSON.stringify(visit) });
      // The visit was probably saved even if the reply is unreadable, so warn against
      // saving it twice.
      return check(
        visitSchema,
        reply,
        "Your visit was sent, but EmPOWER's reply wasn't understood. Check the Costs tab " +
          'before saving it again.',
      );
    },
    async deleteVisit(id: string) {
      await send(`/visits/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    async listMedications(): Promise<MedicationList> {
      const reply = await send('/medications');
      const { records, unreadable } = checkList(medicationSchema, reply, 'medication');
      return { medications: records, unreadable };
    },
    async createMedication(medication: NewMedication): Promise<Medication> {
      const reply = await send('/medications', {
        method: 'POST',
        body: JSON.stringify(medication),
      });
      return check(
        medicationSchema,
        reply,
        "Your medication was sent, but EmPOWER's reply wasn't understood. Check your " +
          'medications before saving it again.',
      );
    },
    async deleteMedication(id: string) {
      await send(`/medications/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    async listQuestionnaires(): Promise<Questionnaire[]> {
      const reply = await send('/questionnaires');
      return checkList(questionnaireSchema, reply, 'questionnaire').records;
    },
    async submitQuestionnaire(questionnaire: NewQuestionnaire): Promise<Questionnaire> {
      const reply = await send('/questionnaires', {
        method: 'POST',
        body: JSON.stringify(questionnaire),
      });
      return check(
        questionnaireSchema,
        reply,
        "Your answers were sent, but EmPOWER's reply wasn't understood. Please let the study " +
          'team know before answering again.',
      );
    },
    async listAppointments(): Promise<AppointmentList> {
      const reply = await send('/appointments');
      const { records, unreadable } = checkList(appointmentSchema, reply, 'appointment');
      return { appointments: records, unreadable };
    },
    async createAppointment(appointment: NewAppointment): Promise<Appointment> {
      const reply = await send('/appointments', {
        method: 'POST',
        body: JSON.stringify(appointment),
      });
      return check(
        appointmentSchema,
        reply,
        "Your appointment was sent, but EmPOWER's reply wasn't understood. Check your " +
          'appointments before adding it again.',
      );
    },
    async listAppointmentOutcomes(): Promise<AppointmentOutcome[]> {
      const reply = await send('/appointments/outcomes');
      // An unreadable outcome is left out: its appointment then shows as still planned, so
      // Home may ask about it again, rather than hide an appointment nobody answered.
      return checkList(appointmentOutcomeSchema, reply, 'appointment outcome').records;
    },
    async recordAppointmentOutcome(outcome: NewAppointmentOutcome): Promise<AppointmentOutcome> {
      const reply = await send('/appointments/outcomes', {
        method: 'POST',
        body: JSON.stringify(outcome),
      });
      return check(appointmentOutcomeSchema, reply);
    },
  };
}
