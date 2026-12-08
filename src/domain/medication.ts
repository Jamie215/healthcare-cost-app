import { z } from 'zod';

import { COST_COVERAGE } from '@/data/visit-types';
import { DOSE_UNITS } from '@/data/medications';

import { typedToIso } from './dates';
import { parseHundredths } from './number-input';
import { EARLIEST_DATE, EARLIEST_DATE_MESSAGE, isoDate, isRealDate, timestamp } from './visit';

/*
 * Medications, as in the prototype's "Add a new medication", "Add a refill" and "Review
 * information" screens. As for visits, the form schema describes what the participant types,
 * the saved schemas describe the record, and `toNewMedication` is the bridge between them.
 */

/**
 * What the participant enters. Every question is required except the start and end dates.
 * "How many days?" is not asked when "Taken daily" is ticked, and the out-of-pocket cost only
 * when "Out of pocket" is one of the types of cost. Hidden answers are ignored.
 */
export const medicationFormSchema = z
  .object({
    name: z.string().optional(),
    dose: z.string().optional(),
    doseUnit: z.string().optional(),
    pillsPerDose: z.string().optional(),
    dosesPerDay: z.string().optional(),
    days: z.string().optional(),
    takenDaily: z.boolean().default(false),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    costTypes: z.array(z.string()).default([]),
    outOfPocket: z.string().optional(),
    outOfPocketUnknown: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    /** A number above zero with up to two decimals, as typed; null when unanswered or wrong. */
    const positive = (path: string, value: string | undefined, empty: string) => {
      const hundredths = parseHundredths(value ?? '');
      if (!value?.trim()) fail(path, empty);
      else if (hundredths === null) fail(path, 'Enter a number like 2 or 1.5');
      else if (hundredths === 0) fail(path, 'Enter a number above 0');
      return hundredths;
    };

    if (!v.name?.trim()) fail('name', 'Enter the name of the medication');
    positive('dose', v.dose, 'Enter the dose');
    if (!DOSE_UNITS.includes(v.doseUnit as (typeof DOSE_UNITS)[number])) {
      fail('doseUnit', 'Select the unit');
    }
    positive('pillsPerDose', v.pillsPerDose, 'Enter the number of pills per dose');
    positive('dosesPerDay', v.dosesPerDay, 'Enter the number of doses per day');
    if (!v.takenDaily) {
      const days = positive('days', v.days, 'Enter the number of days, or tick "Taken daily"');
      if (days !== null && days % 100 !== 0) fail('days', 'Enter a whole number of days');
    }

    // Both dates are optional; when given, they must be real days in order, from 2000 on.
    // Either may be in the future: a course can be planned or still running.
    const dates = (['startDate', 'endDate'] as const).map((path) => {
      const typed = v[path]?.trim();
      if (!typed) return null;
      const iso = typedToIso(typed);
      if (iso === null) fail(path, 'Enter a date as MM/DD/YYYY');
      else if (!isRealDate(iso)) fail(path, 'Enter a valid date');
      else if (iso < EARLIEST_DATE) fail(path, EARLIEST_DATE_MESSAGE);
      else return iso;
      return null;
    });
    if (dates[0] && dates[1] && dates[1] < dates[0]) {
      fail('endDate', "The end date can't be before the start date");
    }

    const types = v.costTypes.filter((t) => (COST_COVERAGE as readonly string[]).includes(t));
    if (types.length === 0) fail('costTypes', 'Select at least one type of cost');
    if (types.includes('Out of pocket') && !v.outOfPocketUnknown) {
      const cents = parseHundredths(v.outOfPocket ?? '');
      if (!v.outOfPocket?.trim()) {
        fail('outOfPocket', 'Enter the out-of-pocket cost, or tick "I don\'t know"');
      } else if (cents === null) fail('outOfPocket', 'Enter an amount like 12.50');
    }
  });

export type MedicationFormValues = z.input<typeof medicationFormSchema>;

/** A medication about to be saved: everything except what the server assigns. */
export const newMedicationSchema = z.object({
  name: z.string().min(1),
  dose: z.number().positive(),
  doseUnit: z.enum(DOSE_UNITS),
  pillsPerDose: z.number().positive(),
  dosesPerDay: z.number().positive(),
  /** How many days it was taken; left out when it is taken daily. */
  days: z.number().int().positive().optional(),
  takenDaily: z.boolean(),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  /** Who paid: one or more of OHIP, private insurance and out of pocket. */
  costTypes: z.array(z.enum(COST_COVERAGE)).min(1),
  /**
   * What the participant paid themselves, in whole cents, when "Out of pocket" is chosen;
   * `null` when they answered "I don't know".
   */
  outOfPocketCents: z.number().int().nonnegative().nullable().optional(),
  /** Entered from a photo of the label, typed in, or a refill of an earlier entry. */
  source: z.enum(['typed', 'label', 'refill']),
});

/** A saved medication, with the id and creation time the server assigns. */
export const medicationSchema = newMedicationSchema.extend({
  id: z.string().min(1),
  createdAt: timestamp,
});

export type NewMedication = z.infer<typeof newMedicationSchema>;
export type Medication = z.infer<typeof medicationSchema>;

/** A blank form: nothing answered, as for visits. */
export function emptyMedicationForm(): MedicationFormValues {
  return {
    name: '',
    dose: '',
    doseUnit: '',
    pillsPerDose: '',
    dosesPerDay: '',
    days: '',
    takenDaily: false,
    startDate: '',
    endDate: '',
    costTypes: [],
    outOfPocket: '',
    outOfPocketUnknown: false,
  };
}

const typedNumber = (n: number) => String(n);

/**
 * A refill starts from an earlier entry's details, as in the prototype ("We've filled in your
 * previous details"). The dates and costs are this refill's own, so they start blank.
 */
export function refillForm(previous: Medication): MedicationFormValues {
  return {
    ...emptyMedicationForm(),
    name: previous.name,
    dose: typedNumber(previous.dose),
    doseUnit: previous.doseUnit,
    pillsPerDose: typedNumber(previous.pillsPerDose),
    dosesPerDay: typedNumber(previous.dosesPerDay),
    days: previous.days === undefined ? '' : typedNumber(previous.days),
    takenDaily: previous.takenDaily,
  };
}

/** Converts validated form values to the record we save. Hidden answers are dropped. */
export function toNewMedication(
  values: MedicationFormValues,
  source: NewMedication['source'],
): NewMedication {
  const v = medicationFormSchema.parse(values);
  const number = (text: string | undefined) => parseHundredths(text ?? '')! / 100;
  const date = (text: string | undefined) => (text?.trim() ? typedToIso(text.trim())! : undefined);
  const costTypes = COST_COVERAGE.filter((t) => v.costTypes.includes(t));
  return {
    name: v.name!.trim(),
    dose: number(v.dose),
    doseUnit: v.doseUnit as NewMedication['doseUnit'],
    pillsPerDose: number(v.pillsPerDose),
    dosesPerDay: number(v.dosesPerDay),
    days: v.takenDaily ? undefined : number(v.days),
    takenDaily: v.takenDaily,
    startDate: date(v.startDate),
    endDate: date(v.endDate),
    costTypes,
    outOfPocketCents: costTypes.includes('Out of pocket')
      ? v.outOfPocketUnknown
        ? null
        : parseHundredths(v.outOfPocket ?? '')!
      : undefined,
    source,
  };
}

/** Numbers as people write them: 1, 1.5, 0.25 (no trailing zeros). */
const plain = (n: number) => String(Math.round(n * 100) / 100);

/** "Aspirin 325 mg", as the prototype names an entry. */
export const medicationTitle = (m: Pick<Medication, 'name' | 'dose' | 'doseUnit'>) =>
  `${m.name} ${plain(m.dose)} ${m.doseUnit}`;

/** "1 pill/dose, 325 mg/day, 3 days", as in the prototype's list of medications. */
export function medicationSummary(m: Medication): string {
  const perDay = m.dose * m.pillsPerDose * m.dosesPerDay;
  const howLong = m.takenDaily ? 'taken daily' : `${m.days} ${m.days === 1 ? 'day' : 'days'}`;
  return `${plain(m.pillsPerDose)} pill/dose, ${plain(perDay)} ${m.doseUnit}/day, ${howLong}`;
}
