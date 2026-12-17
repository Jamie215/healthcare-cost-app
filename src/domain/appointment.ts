import { z } from 'zod';

import {
  BY_APPOINTMENT,
  VISIT_CATEGORIES,
  VISIT_CATEGORY_KEYS,
  type VisitCategory,
  type VisitTypeName,
} from '@/data/visit-types';

import { formatLongDate, typedToIso } from './dates';
import {
  EARLIEST_DATE,
  EARLIEST_DATE_MESSAGE,
  isoDate,
  isRealDate,
  localToday,
  timestamp,
  type Visit,
} from './visit';

/*
 * Appointments the participant tells us about ahead of time, so Home can remind them on the
 * day and open the visit form with the details filled in.
 *
 * EmPOWER doesn't let participants edit or delete what they have saved, so an appointment is
 * never changed after it is saved. What happened to it ("I logged the visit", "It didn't
 * happen", "It moved") is saved as a separate outcome record next to it. The latest outcome
 * is the appointment's status.
 */

/**
 * How far ahead an appointment can be. It catches slips in the year, such as 2062 for 2026.
 * PLACEHOLDER until the study team sets it.
 */
export const APPOINTMENT_MAX_DAYS_AHEAD = 365;

/**
 * For how many days after an appointment Home still asks "Did you go?", when the participant
 * hasn't said what happened. PLACEHOLDER until the study team sets it.
 */
export const APPOINTMENT_FOLLOW_UP_DAYS = 14;

/** Every visit type, in the order of the visit-type list. */
export const ALL_VISIT_TYPES: readonly VisitTypeName[] = VISIT_CATEGORY_KEYS.flatMap(
  (c) => VISIT_CATEGORIES[c].types,
);

/**
 * The visit types arranged by appointment (see BY_APPOINTMENT), for "Add an appointment".
 * Saved appointments may still have any type, so earlier records stay readable.
 */
export const APPOINTMENT_VISIT_TYPES: readonly VisitTypeName[] = ALL_VISIT_TYPES.filter(
  (t) => BY_APPOINTMENT[t],
);

/** The category a visit type belongs to, such as "hospital" for "Emergency Care". */
export function categoryOfType(visitType: string): VisitCategory | undefined {
  return VISIT_CATEGORY_KEYS.find((c) =>
    (VISIT_CATEGORIES[c].types as readonly string[]).includes(visitType),
  );
}

/** "14:30" → "2:30 PM". */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number) as [number, number];
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/**
 * A time as typed, to "HH:MM" on a 24-hour clock, or null when it can't be read. Accepts
 * "2:30 PM", "2:30pm", "2 pm", "14:30" and "9:05". Without AM or PM, the hour is read on a
 * 24-hour clock.
 */
export function parseTime(typed: string): string | null {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/i.exec(typed.trim());
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = m[2] === undefined ? 0 : Number(m[2]);
  const half = m[3]?.toLowerCase().replace(/\./g, '');
  // Without minutes, an hour alone ("14") is too easy to mistype; ask for AM/PM or minutes.
  if (m[2] === undefined && !half) return null;
  if (minute > 59) return null;
  if (half) {
    if (hour < 1 || hour > 12) return null;
    if (half === 'am' && hour === 12) hour = 0;
    if (half === 'pm' && hour !== 12) hour += 12;
  } else if (hour > 23) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** The date `days` after a YYYY-MM-DD date (before it, when negative), as YYYY-MM-DD. */
export function addDays(isoDay: string, days: number): string {
  const [y, m, d] = isoDay.split('-').map(Number) as [number, number, number];
  return localToday(new Date(y, m - 1, d + days));
}

/**
 * What the participant enters on "Add an appointment". Every question is required except the
 * time. The date can't be in the past (it's an appointment still to come), nor more than
 * APPOINTMENT_MAX_DAYS_AHEAD days ahead.
 */
export const appointmentFormSchema = z
  .object({
    visitType: z.string().optional(),
    place: z.string().optional(),
    date: z.string().optional(),
    time: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    if (!(APPOINTMENT_VISIT_TYPES as readonly string[]).includes(v.visitType ?? '')) {
      fail('visitType', 'Select the type of visit');
    }
    if (!v.place?.trim()) fail('place', 'Enter where the appointment is');

    const typed = v.date?.trim() ?? '';
    const day = typedToIso(typed);
    const today = localToday();
    if (!typed) fail('date', 'Enter the date of the appointment');
    else if (day === null) fail('date', 'Enter a date as MM/DD/YYYY');
    else if (!isRealDate(day)) fail('date', 'Enter a valid date');
    else if (day < EARLIEST_DATE) fail('date', EARLIEST_DATE_MESSAGE);
    else if (day < today) fail('date', "The appointment can't be in the past");
    else if (day > addDays(today, APPOINTMENT_MAX_DAYS_AHEAD)) {
      fail('date', 'Check the year: the appointment must be within a year from today');
    }

    if (v.time?.trim() && parseTime(v.time) === null) {
      fail('time', 'Enter a time like 2:30 PM');
    }
  });

export type AppointmentFormValues = z.input<typeof appointmentFormSchema>;

/** A blank form: nothing answered. Moving an appointment starts from the one it replaces. */
export function emptyAppointmentForm(from?: Appointment): AppointmentFormValues {
  return {
    visitType: from?.visitType ?? '',
    place: from?.place ?? '',
    date: '',
    time: '',
  };
}

const time24 = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected a time as HH:MM');

/** An appointment about to be saved: everything except what the server assigns. */
export const newAppointmentSchema = z.object({
  category: z.enum(VISIT_CATEGORY_KEYS as [VisitCategory, ...VisitCategory[]]),
  visitType: z.string().min(1),
  place: z.string().min(1),
  date: isoDate,
  /** "HH:MM" on a 24-hour clock; left out when the participant didn't give a time. */
  time: time24.optional(),
  /** The appointment this one replaces, when the participant said the earlier one moved. */
  replaces: z.string().optional(),
});

/** A saved appointment, with the id and creation time the server assigns. */
export const appointmentSchema = newAppointmentSchema.extend({
  id: z.string().min(1),
  createdAt: timestamp,
});

export type NewAppointment = z.infer<typeof newAppointmentSchema>;
export type Appointment = z.infer<typeof appointmentSchema>;

/** Converts validated form values to the record we save. */
export function toNewAppointment(values: AppointmentFormValues, replaces?: string): NewAppointment {
  appointmentFormSchema.parse(values);
  const time = values.time?.trim() ? parseTime(values.time)! : undefined;
  return {
    category: categoryOfType(values.visitType!)!,
    visitType: values.visitType!,
    place: values.place!.trim(),
    date: typedToIso(values.date!.trim())!,
    time,
    replaces,
  };
}

export const APPOINTMENT_OUTCOMES = ['logged', 'didNotHappen', 'moved'] as const;
export type AppointmentOutcomeKind = (typeof APPOINTMENT_OUTCOMES)[number];

/**
 * What happened to an appointment, saved as its own record. `appointmentRef` is an
 * appointment's id, or `referral:<visit id>` for a referral appointment (see below).
 */
export const newAppointmentOutcomeSchema = z.object({
  appointmentRef: z.string().min(1),
  outcome: z.enum(APPOINTMENT_OUTCOMES),
  /** The visit logged for it, when the outcome is "logged". */
  visitId: z.string().optional(),
});

export const appointmentOutcomeSchema = newAppointmentOutcomeSchema.extend({
  id: z.string().min(1),
  createdAt: timestamp,
});

export type NewAppointmentOutcome = z.infer<typeof newAppointmentOutcomeSchema>;
export type AppointmentOutcome = z.infer<typeof appointmentOutcomeSchema>;

/**
 * One appointment as Home and the appointment list show it, whether the participant added it
 * or it comes from a referral on an earlier visit.
 */
export type AppointmentItem = {
  /** An appointment's id, or `referral:<visit id>`. */
  ref: string;
  source: 'added' | 'referral';
  /** What it is, such as "Physiotherapist" or, for a referral, "MRI". */
  title: string;
  /** Known for added appointments; a referral only knows the test. */
  category?: VisitCategory;
  visitType?: string;
  place?: string;
  date: string;
  time?: string;
};

export const referralRef = (visitId: string) => `referral:${visitId}`;

/**
 * Every appointment: the ones the participant added, and the referral appointments on their
 * visits (as the prototype's "Test/procedure appointment today" card). A referral's
 * appointment is worked out from the visit each time, never saved a second time.
 */
export function appointmentItems(
  appointments: readonly Appointment[],
  visits: readonly Visit[],
): AppointmentItem[] {
  const added: AppointmentItem[] = appointments.map((a) => ({
    ref: a.id,
    source: 'added',
    title: a.visitType,
    category: a.category,
    visitType: a.visitType,
    place: a.place,
    date: a.date,
    time: a.time,
  }));
  const referrals: AppointmentItem[] = visits.flatMap((v) =>
    v.referral
      ? [
          {
            ref: referralRef(v.id),
            source: 'referral' as const,
            title: v.referral.test,
            date: v.referral.appointmentDate,
          },
        ]
      : [],
  );
  return [...added, ...referrals];
}

export type AppointmentStatus = AppointmentOutcomeKind | 'planned';

/** The latest outcome saved for an appointment, or "planned" when there is none. */
export function appointmentStatus(
  ref: string,
  outcomes: readonly AppointmentOutcome[],
): AppointmentStatus {
  const latest = outcomes
    .filter((o) => o.appointmentRef === ref)
    .reduce<AppointmentOutcome | undefined>(
      (last, o) => (!last || Date.parse(o.createdAt) >= Date.parse(last.createdAt) ? o : last),
      undefined,
    );
  return latest?.outcome ?? 'planned';
}

const byDateAndTime = (a: AppointmentItem, b: AppointmentItem) =>
  a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '');

/**
 * The reminders Home shows: planned appointments dated today, then planned ones from the
 * last APPOINTMENT_FOLLOW_UP_DAYS days that nobody said anything about ("Did you go?"), most
 * recent first.
 */
export function dueAppointments(
  items: readonly AppointmentItem[],
  outcomes: readonly AppointmentOutcome[],
  now = new Date(),
): (AppointmentItem & { when: 'today' | 'past' })[] {
  const today = localToday(now);
  const earliest = addDays(today, -APPOINTMENT_FOLLOW_UP_DAYS);
  const planned = items.filter((i) => appointmentStatus(i.ref, outcomes) === 'planned');
  const todays = planned.filter((i) => i.date === today).sort(byDateAndTime);
  const past = planned
    .filter((i) => i.date < today && i.date >= earliest)
    .sort((a, b) => byDateAndTime(b, a));
  return [
    ...todays.map((i) => ({ ...i, when: 'today' as const })),
    ...past.map((i) => ({ ...i, when: 'past' as const })),
  ];
}

/** Planned appointments from today on, soonest first. */
export function upcomingAppointments(
  items: readonly AppointmentItem[],
  outcomes: readonly AppointmentOutcome[],
  now = new Date(),
): AppointmentItem[] {
  const today = localToday(now);
  return items
    .filter((i) => i.date >= today && appointmentStatus(i.ref, outcomes) === 'planned')
    .sort(byDateAndTime);
}

/** "December 18, 2026 at 2:30 PM", or just the date when no time was given. */
export function appointmentWhen(item: Pick<AppointmentItem, 'date' | 'time'>): string {
  const date = formatLongDate(item.date);
  return item.time ? `${date} at ${formatTime(item.time)}` : date;
}

/**
 * The button that records the visit for an appointment already added. Not "Log visit": the
 * participant has already told us about the visit, so what is left is its costs.
 */
export const RECORD_VISIT_COSTS = 'Record visit costs';

/**
 * The words of an appointment's reminder on Home, with its two buttons. A referral
 * appointment today keeps the prototype's title ("Test/procedure appointment today").
 */
export function appointmentReminder(item: AppointmentItem & { when: 'today' | 'past' }): {
  title: string;
  description: string;
  actionLabel: string;
  didNotHappenLabel: string;
} {
  const what = item.place ? `${item.title} at ${item.place}` : item.title;
  if (item.when === 'past') {
    return {
      title: 'Did you go to your appointment?',
      description: `${what}, ${appointmentWhen(item)}. If you went, record the visit and its costs.`,
      actionLabel: 'Yes, record costs',
      didNotHappenLabel: "No, it didn't happen",
    };
  }
  const buttons = { actionLabel: RECORD_VISIT_COSTS, didNotHappenLabel: "It didn't happen" };
  if (item.source === 'referral') {
    return {
      title: 'Test/procedure appointment today',
      description: `You previously logged a referral for ${item.title}. Your appointment is scheduled for today.`,
      ...buttons,
    };
  }
  return {
    title: 'Appointment today',
    description: `${what}${item.time ? ` at ${formatTime(item.time)}` : ''}. Afterwards, record the visit and its costs.`,
    ...buttons,
  };
}
