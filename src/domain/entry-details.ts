import { STUDY } from '@/config/study';
import {
  KNEE_TEST_CATEGORIES,
  KNEE_VISIT_CATEGORIES,
  VISIT_QUESTIONS,
  type VisitQuestion,
} from '@/data/visit-types';

import { formatCents } from './costs';
import { formatLongDate } from './dates';
import { medicationTitle, type Medication } from './medication';
import type { Visit } from './visit';

/** One answer on the details screen: the question as the form asked it, and the answer. */
export type DetailRow = { label: string; value: string };

/** A group of answers shown in one card, such as "Expenses". */
export type DetailSection = { title: string; rows: DetailRow[] };

/**
 * The top of an entry's details screen: the title (as in the list of costs) and a line saying
 * what and when. The answer rows below leave out whatever these already say, so the name and
 * date aren't repeated.
 */
export type EntryHeading = { title: string; subtitle: string };

/**
 * A visit's title is the hospital's name when there is one, otherwise its type. The line under
 * it gives the type (unless that's already the title) and the date: "Pharmacy" over "December
 * 1, 2026", or "Toronto General Hospital" over "Emergency Care · December 1, 2026".
 */
export function visitHeading(visit: Visit): EntryHeading {
  const title = visit.hospitalName ?? visit.visitType;
  const date = formatLongDate(visit.date);
  return { title, subtitle: title === visit.visitType ? date : `${visit.visitType} · ${date}` };
}

/**
 * A medication's title is its name and dose ("Aspirin 325 mg"). The line under it says
 * "Medication", with the day its cost counts on when there is no start date (the day it was
 * entered); a start date is listed with the end date below instead.
 */
export function medicationHeading(m: Medication, countsOn: string): EntryHeading {
  return {
    title: medicationTitle(m),
    subtitle: m.startDate ? 'Medication' : `Medication · entered ${formatLongDate(countsOn)}`,
  };
}

/** What an amount answered "I don't know" (saved as `null`) reads as. Never $0. */
export const NOT_KNOWN = 'Not known';
/** An optional answer left blank. */
export const NOT_GIVEN = 'Not given';

const yesNo = (answer: boolean | undefined) => (answer ? 'Yes' : 'No');
const amount = (cents: number | null) => (cents === null ? NOT_KNOWN : formatCents(cents));
/** Numbers as people write them: 1, 1.5, 0.25 (no trailing zeros). */
const plain = (n: number) => String(Math.round(n * 100) / 100);
const hours = (n: number) => `${plain(n)} ${n === 1 ? 'hour' : 'hours'}`;

/**
 * A saved visit as labelled answers, in the order the form asked them. Only the questions this
 * visit type asks are listed (see VISIT_QUESTIONS). A question that was asked but has no saved
 * follow-up was answered No: the form saves follow-ups only after Yes. Labels use the form's
 * own wording so participants recognise them. The type, the date and the hospital's name are
 * left out: the screen's title and the line under it already say them (see visitHeading).
 */
export function visitDetails(visit: Visit): DetailSection[] {
  const c = visit.category;
  const kneeVisit = KNEE_VISIT_CATEGORIES.includes(c);
  const kneeRow: DetailRow = {
    label: `Visit was related to ${STUDY.eventOfInterest}`,
    value: yesNo(visit.kneeRelated),
  };

  const rows: DetailRow[] = [];

  const questionRows: Record<VisitQuestion, () => DetailRow[]> = {
    // The name is the screen's title; only its absence needs saying.
    hospitalName: () =>
      visit.hospitalName ? [] : [{ label: 'Name of hospital', value: NOT_GIVEN }],
    reason: () => [
      { label: 'Reason for visit', value: visit.reason ?? NOT_GIVEN },
      ...(kneeVisit ? [kneeRow] : []),
    ],
    overnight: () => {
      const stay = visit.hospitalStay;
      if (!stay) return [{ label: 'Were you admitted overnight?', value: 'No' }];
      return [
        { label: 'Were you admitted overnight?', value: 'Yes' },
        { label: 'Admission date', value: formatLongDate(stay.admissionDate) },
        { label: 'Discharge date', value: formatLongDate(stay.dischargeDate) },
        { label: 'Major surgery/procedure if any', value: stay.majorProcedure ?? NOT_GIVEN },
        { label: 'Discharge to', value: stay.dischargeTo ?? NOT_GIVEN },
      ];
    },
    location: () => [{ label: 'Location', value: visit.location ?? NOT_GIVEN }],
    tests: () => {
      const test = visit.test;
      if (!test) return [{ label: 'Did you have any tests/imaging done?', value: 'No' }];
      return [
        { label: 'Did you have any tests/imaging done?', value: 'Yes' },
        { label: 'Tests/procedure done', value: test.test },
        ...(KNEE_TEST_CATEGORIES.includes(c)
          ? [
              {
                label: `Test/imaging was related to ${STUDY.eventOfInterest}`,
                value: yesNo(test.kneeRelated),
              },
            ]
          : []),
      ];
    },
    costType: () => [
      { label: 'Type of cost', value: visit.costCoverage ?? NOT_GIVEN },
      // Asked only after "Out of pocket". Visits saved before that change may have a cost
      // with another type of cost, so show any cost that was saved.
      ...(visit.visitCostCents !== undefined
        ? [
            {
              label: 'How much did you pay for this visit?',
              value: amount(visit.visitCostCents),
            },
          ]
        : []),
      ...(kneeVisit ? [kneeRow] : []),
    ],
    referral: () => {
      const referral = visit.referral;
      if (!referral) return [{ label: 'Were you referred for a test/procedure?', value: 'No' }];
      return [
        { label: 'Were you referred for a test/procedure?', value: 'Yes' },
        { label: 'Test/procedure referred for', value: referral.test },
        { label: 'Date of appointment', value: formatLongDate(referral.appointmentDate) },
      ];
    },
    employment: () => {
      const label = 'Did you take any time off paid employment for this visit?';
      if (visit.timeOffWorkHours === undefined) return [{ label, value: 'No' }];
      return [
        { label, value: 'Yes' },
        { label: 'Number of hours off paid employment', value: hours(visit.timeOffWorkHours) },
      ];
    },
  };

  for (const q of VISIT_QUESTIONS[c] as readonly VisitQuestion[]) {
    rows.push(...questionRows[q]());
  }

  const expenses: DetailRow[] =
    visit.expenses.length === 0
      ? [{ label: 'Other expenses', value: 'None' }]
      : visit.expenses.map((e) => ({ label: e.type, value: amount(e.amountCents) }));

  const assistance: DetailRow[] = visit.assistance
    ? [
        { label: 'Number of hours of assistance', value: hours(visit.assistance.hours) },
        { label: 'Number of hours off paid employment', value: hours(visit.assistance.workHours) },
      ]
    : [{ label: 'Help from a relative or friend', value: 'None' }];

  return [
    { title: 'Visit details', rows },
    { title: 'Expenses', rows: expenses },
    { title: 'Help from a relative or friend', rows: assistance },
  ];
}

const SOURCES: Record<Medication['source'], string> = {
  typed: 'Typed in',
  label: 'From a photo of the label',
  refill: 'Refill of an earlier entry',
};

/**
 * A saved medication as labelled answers, in the order the form asked them. The name and dose
 * are left out: they are the screen's title (see medicationHeading).
 */
export function medicationDetails(m: Medication): DetailSection[] {
  const rows: DetailRow[] = [
    { label: 'Pills per dose', value: plain(m.pillsPerDose) },
    { label: 'Doses per day', value: plain(m.dosesPerDay) },
    m.takenDaily
      ? { label: 'How long', value: 'Taken daily' }
      : { label: 'How many days?', value: `${m.days} ${m.days === 1 ? 'day' : 'days'}` },
    { label: 'Start date', value: m.startDate ? formatLongDate(m.startDate) : NOT_GIVEN },
    { label: 'End date', value: m.endDate ? formatLongDate(m.endDate) : NOT_GIVEN },
    { label: 'Type of cost', value: m.costTypes.join(', ') },
    // Asked only after "Out of pocket".
    ...(m.outOfPocketCents !== undefined
      ? [{ label: 'Out-of-pocket cost for this medication', value: amount(m.outOfPocketCents) }]
      : []),
    { label: 'Entered', value: SOURCES[m.source] },
  ];
  return [{ title: 'Medication details', rows }];
}
