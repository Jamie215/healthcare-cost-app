import { z } from 'zod';

import {
  asks,
  COST_COVERAGE,
  EXPENSE_TYPES,
  KNEE_TEST_CATEGORIES,
  KNEE_VISIT_CATEGORIES,
  SPECIALIST_LOCATIONS,
  TESTS_AND_PROCEDURES,
  VISIT_CATEGORIES,
  VISIT_CATEGORY_KEYS,
  type VisitCategory,
} from '@/data/visit-types';

import { isoToTyped, typedToIso } from './dates';
import { parseHundredths } from './number-input';

/**
 * True when YYYY-MM-DD names a real calendar day. `Date.parse` alone is not enough: it
 * rolls impossible days over (2026-02-30 becomes 2 March), so we build the date and check
 * the year, month and day come back unchanged.
 */
export const isRealDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a date as YYYY-MM-DD')
  .refine(isRealDate, 'Enter a valid date');

/**
 * A moment set by the server, such as when a record was created: any text that reads as a
 * date and time ("2026-12-01T12:00:00.000Z", or a plain "2026-12-01"). Checked because the app
 * calculates with it: unreadable text gives "not a number", which would quietly break
 * comparisons, such as when the next check-in is due.
 */
export const timestamp = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), 'Expected a date and time');

/**
 * Today's date as YYYY-MM-DD in the phone's own time zone. Not `toISOString()`, which uses
 * UTC: in Toronto, UTC is already tomorrow after 7 pm, so a UTC "today" would let
 * tomorrow's date through every evening.
 */
export function localToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * The earliest date a participant can type anywhere in the app, as YYYY-MM-DD. It catches
 * slips in the year, such as 1026 for 2026, without blocking long-term medications started
 * years ago. PLACEHOLDER: 1 January 2000 until the study team sets it, or until EmPOWER can
 * tell us each participant's study start date, which would be a tighter limit for visits.
 */
export const EARLIEST_DATE = '2000-01-01';
export const EARLIEST_DATE_MESSAGE = 'Check the year: the date must be 2000 or later';

/** A date as typed on a form: MM/DD/YYYY, as in the prototype, a real day, not before 2000. */
const typedDate = z
  .string()
  .regex(/^\d{2}\/\d{2}\/\d{4}$/, 'Enter a date as MM/DD/YYYY')
  .refine((s) => {
    const iso = typedToIso(s);
    return iso === null || isRealDate(iso);
  }, 'Enter a valid date')
  // YYYY-MM-DD strings sort in date order, so dates can be compared as plain text.
  .refine((s) => {
    const iso = typedToIso(s);
    return iso === null || iso >= EARLIEST_DATE;
  }, EARLIEST_DATE_MESSAGE);

/** A typed date as YYYY-MM-DD. Only for dates the schema has already checked. */
const iso = (typed: string | undefined) => typedToIso(typed ?? '')!;

/** A typed date of something that has already happened: today or earlier. */
const pastDate = (message: string) =>
  typedDate.refine((s) => {
    const date = typedToIso(s);
    return date === null || date <= localToday();
  }, message);

const visitDate = pastDate("The visit date can't be in the future");

const yesNo = z.enum(['yes', 'no'], { error: 'Choose Yes or No' });

/**
 * Parses a non-negative number with at most two decimal places from a text field, as whole
 * hundredths (see `parseHundredths`): "12.50", "12,5", "12." and ".5" are fine, "12.505" is
 * not. Empty text is "not answered", never zero.
 */
const hundredths = (emptyMessage: string, formatMessage: string) =>
  z
    .string()
    .trim()
    .min(1, emptyMessage)
    .transform((s, ctx) => {
      const value = parseHundredths(s);
      if (value === null) {
        ctx.addIssue({ code: 'custom', message: formatMessage });
        return z.NEVER;
      }
      return value;
    });

/**
 * "I don't know" for an amount. Three answers stay distinct: blank is "not answered" (an
 * error), an amount is known (0 included), and "I don't know" is answered but unknown. Saved
 * records use `null` for "I don't know", never 0, so analysis can tell them apart.
 */
export const DONT_KNOW_AMOUNT = "I don't know the amount";

/** One expense row as typed. `amount` parses to whole cents: "12.50" → 1250. */
export const expenseRowSchema = z.object({
  type: z.enum(EXPENSE_TYPES, { error: 'Select an expense type' }),
  amount: hundredths('Enter the cost, or tick "I don\'t know"', 'Enter an amount like 12.50'),
});

const optionalText = z.string().optional();

/**
 * What the participant enters on the visit form. All visible questions are required;
 * hidden follow-ups (answered "No") are ignored, matching the prototype's rules.
 *
 * The object shape only checks types (everything may be unanswered) and every
 * requirement lives in `superRefine`, so a single submit reports every unanswered
 * question at once. Zod skips refinements when the base shape fails.
 */
export const visitFormSchema = z
  .object({
    category: z.enum(VISIT_CATEGORY_KEYS as [VisitCategory, ...VisitCategory[]]),
    visitType: optionalText,
    date: optionalText,
    hospitalName: optionalText,
    reason: optionalText,
    // Unchecked means No; the prototype doesn't ask participants to confirm a No.
    kneeRelated: z.boolean().default(false),
    admitted: z.enum(['yes', 'no']).optional(),
    admissionDate: optionalText,
    dischargeDate: optionalText,
    majorProcedure: optionalText,
    dischargeTo: optionalText,
    location: z.enum(SPECIALIST_LOCATIONS).optional(),
    testsDone: z.enum(['yes', 'no']).optional(),
    testDone: optionalText,
    testKneeRelated: z.boolean().default(false),
    visitCost: optionalText,
    visitCostUnknown: z.boolean().default(false),
    costCoverage: z.enum(COST_COVERAGE).optional(),
    timeOffWork: z.enum(['yes', 'no']).optional(),
    timeOffWorkHours: optionalText,
    referred: z.enum(['yes', 'no']).optional(),
    referredFor: optionalText,
    appointmentDate: optionalText,
    hadExpenses: z.enum(['yes', 'no']).optional(),
    expenses: z
      .array(z.object({ type: z.string(), amount: z.string(), unknown: z.boolean().optional() }))
      .default([]),
    assisted: z.enum(['yes', 'no']).optional(),
    assistanceHours: optionalText,
    assistanceWorkHours: optionalText,
  })
  .superRefine((v, ctx) => {
    /**
     * Reports only the first problem for a field, so each question shows one message.
     * Returns whether the value passed, so later checks can build on it.
     */
    const check = (schema: z.ZodType, value: unknown, path: (string | number)[]) => {
      const r = schema.safeParse(value);
      if (!r.success) ctx.addIssue({ code: 'custom', path, message: r.error.issues[0]!.message });
      return r.success;
    };
    const oneOf = (options: readonly string[], message: string) =>
      z.string({ error: message }).refine((s) => options.includes(s), message);

    check(oneOf(VISIT_CATEGORIES[v.category].types, 'Select the type of visit'), v.visitType, [
      'visitType',
    ]);
    const dateOk = check(visitDate, v.date ?? '', ['date']);
    const text = (message: string) => z.string().trim().min(1, message);
    const hours = hundredths('Enter the hours', 'Enter hours like 2 or 1.5');
    const c = v.category;

    if (asks(c, 'hospitalName')) {
      check(text('Enter the name of the hospital'), v.hospitalName ?? '', ['hospitalName']);
    }
    if (asks(c, 'reason'))
      check(text('Enter the reason for the visit'), v.reason ?? '', ['reason']);

    if (asks(c, 'overnight')) {
      check(yesNo, v.admitted, ['admitted']);
      if (v.admitted === 'yes') {
        // Both have happened: the form goes on to ask where the participant went next.
        const inOk = check(
          pastDate("The admission date can't be in the future"),
          v.admissionDate ?? '',
          ['admissionDate'],
        );
        const outOk = check(
          pastDate("The discharge date can't be in the future"),
          v.dischargeDate ?? '',
          ['dischargeDate'],
        );
        if (inOk && outOk && iso(v.dischargeDate) < iso(v.admissionDate)) {
          ctx.addIssue({
            code: 'custom',
            path: ['dischargeDate'],
            message: "The discharge date can't be before the admission date",
          });
        }
        check(text('Enter where you went after the hospital'), v.dischargeTo ?? '', [
          'dischargeTo',
        ]);
      }
    }
    if (asks(c, 'location')) {
      check(oneOf(SPECIALIST_LOCATIONS, 'Choose where the visit was'), v.location, ['location']);
    }
    if (asks(c, 'tests')) {
      check(yesNo, v.testsDone, ['testsDone']);
      if (v.testsDone === 'yes') {
        check(oneOf(TESTS_AND_PROCEDURES, 'Select the test or procedure'), v.testDone, [
          'testDone',
        ]);
      }
    }
    if (asks(c, 'costType')) {
      check(oneOf(COST_COVERAGE, 'Select the type of cost'), v.costCoverage, ['costCoverage']);
      // Participants are asked what they paid only when they paid it themselves.
      if (v.costCoverage === 'Out of pocket' && !v.visitCostUnknown) {
        check(
          hundredths(
            'Enter how much you paid, or tick "I don\'t know"',
            'Enter an amount like 75.00',
          ),
          v.visitCost ?? '',
          ['visitCost'],
        );
      }
    }
    if (asks(c, 'referral')) {
      check(yesNo, v.referred, ['referred']);
      if (v.referred === 'yes') {
        check(oneOf(TESTS_AND_PROCEDURES, 'Select the test or procedure'), v.referredFor, [
          'referredFor',
        ]);
        // The appointment may be past or future (visits are often recorded later), but not
        // before the visit that led to the referral.
        const appointmentOk = check(typedDate, v.appointmentDate ?? '', ['appointmentDate']);
        if (dateOk && appointmentOk && iso(v.appointmentDate) < iso(v.date)) {
          ctx.addIssue({
            code: 'custom',
            path: ['appointmentDate'],
            message: "The appointment can't be before the visit",
          });
        }
      }
    }
    if (asks(c, 'employment')) {
      check(yesNo, v.timeOffWork, ['timeOffWork']);
      if (v.timeOffWork === 'yes') check(hours, v.timeOffWorkHours ?? '', ['timeOffWorkHours']);
    }
    check(yesNo, v.hadExpenses, ['hadExpenses']);
    if (v.hadExpenses === 'yes') {
      if (v.expenses.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['expenses'], message: 'Add at least one expense' });
      }
      v.expenses.forEach((row, i) => {
        check(expenseRowSchema.shape.type, row.type, ['expenses', i, 'type']);
        if (!row.unknown) {
          check(expenseRowSchema.shape.amount, row.amount, ['expenses', i, 'amount']);
        }
      });
    }
    check(yesNo, v.assisted, ['assisted']);
    if (v.assisted === 'yes') {
      check(hours, v.assistanceHours ?? '', ['assistanceHours']);
      check(hours, v.assistanceWorkHours ?? '', ['assistanceWorkHours']);
    }
  });

export type VisitFormValues = z.input<typeof visitFormSchema>;

/*
 * Saved records. These schemas describe a visit as it is stored by EmPOWER (or the mock), and
 * the types below are derived from them, so there is one description instead of two that can
 * drift apart. The form schema above describes what the participant types; `toNewVisit` is
 * the one bridge between the two.
 *
 * Only what the app uses is required. Unknown extra fields are dropped, not rejected, so the
 * app keeps working if EmPOWER adds a field. Saved dates must be real calendar days, but are
 * not checked against "today": that rule is for typing, and a server's clock may differ.
 */

/**
 * A saved expense. Money is stored as a whole number of cents (12.50 dollars is 1250), so
 * totals are exact and the unit is clear to anyone reading exported data.
 */
export const expenseSchema = z.object({
  type: z.enum(EXPENSE_TYPES),
  /** `null` when the participant answered "I don't know". */
  amountCents: z.number().int().nonnegative().nullable(),
});

/** A visit about to be saved: everything except what the server assigns. */
export const newVisitSchema = z.object({
  category: z.enum(VISIT_CATEGORY_KEYS as [VisitCategory, ...VisitCategory[]]),
  visitType: z.string().min(1),
  date: isoDate,
  hospitalName: z.string().optional(),
  reason: z.string().optional(),
  /** "Visit was related to knee replacement" (confirmed by the study team). */
  kneeRelated: z.boolean().optional(),
  /** Hospital visits with an overnight stay. */
  hospitalStay: z
    .object({
      admissionDate: isoDate,
      dischargeDate: isoDate,
      majorProcedure: z.string().optional(),
      /**
       * Where the participant went next, such as another hospital or home. Optional here only
       * so visits saved before this question was added can still be read.
       */
      dischargeTo: z.string().optional(),
    })
    .optional(),
  location: z.enum(SPECIALIST_LOCATIONS).optional(),
  /** A test or imaging done at the visit (not a referral for one). */
  test: z.object({ test: z.string(), kneeRelated: z.boolean().optional() }).optional(),
  /**
   * What the participant paid for the visit itself, asked for specialty clinic and other visits
   * only when the type of cost is "Out of pocket". (Visits saved before this change may also
   * have a cost with another type of cost; it isn't counted in the participant's totals.)
   * `null` when they answered "I don't know".
   */
  visitCostCents: z.number().int().nonnegative().nullable().optional(),
  /** Who paid for the visit (OHIP, private insurance, out of pocket). */
  costCoverage: z.enum(COST_COVERAGE).optional(),
  timeOffWorkHours: z.number().nonnegative().optional(),
  referral: z.object({ test: z.string(), appointmentDate: isoDate }).optional(),
  expenses: z.array(expenseSchema),
  /** Help from a relative or friend: their hours helping, and their hours off paid work. */
  assistance: z
    .object({ hours: z.number().nonnegative(), workHours: z.number().nonnegative() })
    .optional(),
});

/** A saved visit, with the id and creation time the server assigns. */
export const visitSchema = newVisitSchema.extend({
  id: z.string().min(1),
  createdAt: timestamp,
});

export type Expense = z.infer<typeof expenseSchema>;
export type NewVisit = z.infer<typeof newVisitSchema>;
export type Visit = z.infer<typeof visitSchema>;

/**
 * Blank form for a visit type chosen from the list. Questions start unanswered (no Yes/No
 * preselected), as in the prototype. A type that doesn't belong to the category is left
 * blank, so the form asks for it instead of saving a wrong one.
 */
export function emptyVisitForm(
  category: VisitCategory,
  visitType?: string,
): Partial<VisitFormValues> {
  const types: readonly string[] = VISIT_CATEGORIES[category].types;
  return {
    category,
    visitType:
      visitType && types.includes(visitType) ? visitType : types.length === 1 ? types[0] : '',
    date: '',
    hospitalName: '',
    reason: '',
    kneeRelated: false,
    admissionDate: '',
    dischargeDate: '',
    majorProcedure: '',
    dischargeTo: '',
    testDone: '',
    testKneeRelated: false,
    visitCost: '',
    visitCostUnknown: false,
    timeOffWorkHours: '',
    referredFor: '',
    appointmentDate: '',
    expenses: [],
    assistanceHours: '',
    assistanceWorkHours: '',
  };
}

/**
 * What a visit form can start with when it is opened from an appointment, or from a place the
 * participant seems to be at: the date (YYYY-MM-DD) and the name of the place.
 */
export type VisitPrefill = { date?: string; place?: string };

/**
 * A visit form started from an appointment or a place. The date is filled in only when it can
 * be a visit date (a real day, not in the future); the place only where the form asks for one,
 * which is "Name of hospital" on hospital visits. Every question stays unanswered.
 */
export function prefilledVisitForm(
  category: VisitCategory,
  visitType: string | undefined,
  { date, place }: VisitPrefill = {},
): Partial<VisitFormValues> {
  const usableDate =
    date && isoDate.safeParse(date).success && date >= EARLIEST_DATE && date <= localToday();
  return {
    ...emptyVisitForm(category, visitType),
    date: usableDate ? isoToTyped(date) : '',
    hospitalName: asks(category, 'hospitalName') && place ? place.trim() : '',
  };
}

/** Converts validated form values to the record we save. Hidden follow-ups are dropped. */
export function toNewVisit(values: VisitFormValues): NewVisit {
  const v = visitFormSchema.parse(values);
  const c = v.category;
  /** Hours as typed ("1.5") to a number. Only called for answers the schema has checked. */
  const hours = (text: string | undefined) => parseHundredths(text ?? '')! / 100;
  const trimmed = (text: string | undefined) => text?.trim() || undefined;
  return {
    category: c,
    visitType: v.visitType!,
    date: iso(v.date),
    hospitalName: asks(c, 'hospitalName') ? trimmed(v.hospitalName) : undefined,
    reason: asks(c, 'reason') ? trimmed(v.reason) : undefined,
    kneeRelated: KNEE_VISIT_CATEGORIES.includes(c) ? v.kneeRelated : undefined,
    hospitalStay:
      asks(c, 'overnight') && v.admitted === 'yes'
        ? {
            admissionDate: iso(v.admissionDate),
            dischargeDate: iso(v.dischargeDate),
            majorProcedure: trimmed(v.majorProcedure),
            dischargeTo: trimmed(v.dischargeTo),
          }
        : undefined,
    location: asks(c, 'location') ? v.location : undefined,
    test:
      asks(c, 'tests') && v.testsDone === 'yes'
        ? {
            test: v.testDone!,
            kneeRelated: KNEE_TEST_CATEGORIES.includes(c) ? v.testKneeRelated : undefined,
          }
        : undefined,
    visitCostCents:
      asks(c, 'costType') && v.costCoverage === 'Out of pocket'
        ? v.visitCostUnknown
          ? null
          : parseHundredths(v.visitCost ?? '')!
        : undefined,
    costCoverage: asks(c, 'costType') ? v.costCoverage : undefined,
    timeOffWorkHours:
      asks(c, 'employment') && v.timeOffWork === 'yes' ? hours(v.timeOffWorkHours) : undefined,
    referral:
      asks(c, 'referral') && v.referred === 'yes'
        ? { test: v.referredFor!, appointmentDate: iso(v.appointmentDate) }
        : undefined,
    expenses:
      v.hadExpenses === 'yes'
        ? v.expenses.map((e) =>
            e.unknown
              ? { type: expenseRowSchema.shape.type.parse(e.type), amountCents: null }
              : (({ type, amount }) => ({ type, amountCents: amount }))(expenseRowSchema.parse(e)),
          )
        : [],
    assistance:
      v.assisted === 'yes'
        ? { hours: hours(v.assistanceHours), workHours: hours(v.assistanceWorkHours) }
        : undefined,
  };
}
