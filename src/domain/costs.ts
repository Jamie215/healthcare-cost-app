import type { VisitCategory } from '@/data/visit-types';

import { medicationTitle, type Medication } from './medication';
import { localToday, type Visit } from './visit';

export type CostSummary = {
  /** Known costs of visits, their related expenses and medications, in whole cents. */
  totalExpenseCents: number;
  /** Amounts answered "I don't know", left out of the total. */
  unknownCount: number;
  visitCount: number;
  medicationCount: number;
  hoursOffWork: number;
};

/** One line in a list of costs: a visit or a medication, with its date and total. */
export type CostEntry = {
  id: string;
  /** The visit's category, for its icon, or "medication". */
  kind: VisitCategory | 'medication';
  title: string;
  /** YYYY-MM-DD. */
  date: string;
  /** The known amounts, in cents. */
  cents: number;
  /** How many of its amounts were answered "I don't know". */
  unknownCount: number;
};

/** A known amount, or 0 for "I don't know" (`null`) and unasked (`undefined`). */
const known = (cents: number | null | undefined) => cents ?? 0;

/**
 * Adds numbers that have at most two decimal places, such as hours, without floating-point
 * noise. Computers store decimals in binary, so 0.1 + 0.2 is 0.30000000000000004; summing
 * whole hundredths and dividing once at the end avoids that. Money needs no such care: it is
 * stored in whole cents, and whole numbers add up exactly.
 */
export const sumHundredths = (values: readonly number[]) =>
  values.reduce((sum, n) => sum + Math.round(n * 100), 0) / 100;

const sum = (values: readonly number[]) => values.reduce((total, n) => total + n, 0);

/**
 * What one visit cost the participant themselves, in cents: its related expenses, plus the
 * cost of the visit (asked for specialty clinic and other visits) only when they paid it out of
 * pocket. Participants see only their own spending; costs paid by OHIP or insurance are left to
 * the study's system-level estimate. (The prototype counted the cost of visit whoever paid.)
 */
export const visitTotalCents = (visit: Visit) =>
  (visit.costCoverage === 'Out of pocket' ? known(visit.visitCostCents) : 0) +
  sum(visit.expenses.map((e) => known(e.amountCents)));

/**
 * Which of a visit's out-of-pocket amounts were answered "I don't know", by name ("Cost of
 * visit", or the expense type such as "Meal"), so the details screen can say which.
 */
export const visitUnknownItems = (visit: Visit): string[] => [
  ...(visit.costCoverage === 'Out of pocket' && visit.visitCostCents === null
    ? ['Cost of visit']
    : []),
  ...visit.expenses.filter((e) => e.amountCents === null).map((e) => e.type),
];

/** How many of a visit's out-of-pocket amounts were answered "I don't know". */
export const visitUnknownCount = (visit: Visit) => visitUnknownItems(visit).length;

/** What the participant paid for a medication themselves, in cents (0 when covered). */
export const medicationCents = (m: Medication) => known(m.outOfPocketCents);

/** ["Medication cost"] when the participant didn't know what they paid for it, else []. */
export const medicationUnknownItems = (m: Medication): string[] =>
  m.outOfPocketCents === null ? ['Medication cost'] : [];

/** 1 when the participant didn't know what they paid for a medication. */
export const medicationUnknownCount = (m: Medication) => (m.outOfPocketCents === null ? 1 : 0);

/**
 * The day a medication counts on: its start date, or else the day it was entered (in the
 * phone's time zone, as for visits).
 */
export const medicationDate = (m: Medication) => m.startDate ?? localToday(new Date(m.createdAt));

/** Visits and medications as one list, newest first, for the Costs tab. */
export function costEntries(
  visits: readonly Visit[],
  medications: readonly Medication[],
): CostEntry[] {
  return [
    ...visits.map((v) => ({
      id: v.id,
      kind: v.category,
      title: v.hospitalName ?? v.visitType,
      date: v.date,
      cents: visitTotalCents(v),
      unknownCount: visitUnknownCount(v),
    })),
    ...medications.map((m) => ({
      id: m.id,
      kind: 'medication' as const,
      title: medicationTitle(m),
      date: medicationDate(m),
      cents: medicationCents(m),
      unknownCount: medicationUnknownCount(m),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Cost summary: costs of visits, related expenses and medications, as the prototype adds
 * them up. Which categories and periods to show is still an open study decision (handoff 3.1).
 */
export function summarizeCosts(
  visits: readonly Visit[],
  medications: readonly Medication[] = [],
): CostSummary {
  return {
    totalExpenseCents: sum(visits.map(visitTotalCents)) + sum(medications.map(medicationCents)),
    unknownCount: sum(visits.map(visitUnknownCount)) + sum(medications.map(medicationUnknownCount)),
    visitCount: visits.length,
    medicationCount: medications.length,
    hoursOffWork: sumHundredths(visits.map((v) => v.timeOffWorkHours ?? 0)),
  };
}

/**
 * Total of the entries dated in the current calendar month, in cents.
 * (The prototype's "Costs this Month" added up every entry, whatever its date.)
 */
export function thisMonthCents(entries: readonly CostEntry[], now = new Date()): number {
  return sum(inThisMonth(entries, now).map((e) => e.cents));
}

/** How many amounts dated this month were answered "I don't know". */
export function thisMonthUnknownCount(entries: readonly CostEntry[], now = new Date()): number {
  return sum(inThisMonth(entries, now).map((e) => e.unknownCount));
}

/** The costs of one calendar month, for the Costs tab's list. */
export type CostMonth = {
  /** "2026-12". */
  month: string;
  /** "December 2026". */
  label: string;
  /** The month's known amounts, in cents. */
  cents: number;
  /** How many of the month's amounts were answered "I don't know". */
  unknownCount: number;
  /** Newest first. */
  entries: CostEntry[];
};

const monthLabel = new Intl.DateTimeFormat('en-CA', { month: 'long', year: 'numeric' });

/**
 * Entries grouped by the calendar month of their date (the same date the totals use), newest
 * month first, each with its own total.
 */
export function costsByMonth(entries: readonly CostEntry[]): CostMonth[] {
  const months = new Map<string, CostEntry[]>();
  for (const entry of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    const month = entry.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), entry]);
  }
  return [...months.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, list]) => {
      const [year, m] = month.split('-').map(Number) as [number, number];
      return {
        month,
        label: monthLabel.format(new Date(year, m - 1, 1)),
        cents: sum(list.map((e) => e.cents)),
        unknownCount: sum(list.map((e) => e.unknownCount)),
        entries: list,
      };
    });
}

function inThisMonth(entries: readonly CostEntry[], now: Date) {
  const month = localToday(now).slice(0, 7); // "2026-12"
  return entries.filter((e) => e.date.startsWith(month));
}

/**
 * The note under a total (Home's month, the Costs tab) when some amounts were answered "I don't
 * know": the total gets an asterisk, and this line explains it. Totals keep it short; an
 * entry's details name each cost not known. **Draft wording**, for the study team to review.
 */
export const UNKNOWN_COSTS_FOOTNOTE = "* Costs you didn't know aren't included in this total.";

/**
 * A total as shown on Home and the Costs tab: "$12.50", or "$12.50*" when some amounts were
 * answered "I don't know" (see UNKNOWN_COSTS_FOOTNOTE). `spoken` says the same in words, since
 * screen readers read "*" as "star".
 */
export function totalAmountParts(
  cents: number,
  unknownCount: number,
): { amount: string; footnote: string | null; spoken: string } {
  const amount = formatCents(cents);
  if (unknownCount === 0) return { amount, footnote: null, spoken: amount };
  return {
    amount: `${amount}*`,
    footnote: UNKNOWN_COSTS_FOOTNOTE,
    spoken: `${amount}, not including costs you didn't know`,
  };
}

/** "1 cost not known", "2 costs not known". */
export const unknownCostsLabel = (count: number) =>
  `${count} ${count === 1 ? 'cost' : 'costs'} not known`;

/**
 * An entry's amount as shown in a list, in two parts: the known amount, and a short note for
 * amounts answered "I don't know" ("+1 not known"), shown on its own line under the amount.
 * "$12.50 + not known" on one line read as if "not known" were part of the sum. When no amount
 * is known, the amount reads "Not known" (never $0.00) and needs no note. `spoken` is the same
 * for screen readers, in words.
 */
export function entryAmountParts(entry: Pick<CostEntry, 'cents' | 'unknownCount'>): {
  amount: string;
  note: string | null;
  spoken: string;
} {
  if (entry.unknownCount === 0) {
    const amount = formatCents(entry.cents);
    return { amount, note: null, spoken: amount };
  }
  if (entry.cents === 0) return { amount: 'Not known', note: null, spoken: 'cost not known' };
  const amount = formatCents(entry.cents);
  return {
    amount,
    note: `+${entry.unknownCount} not known`,
    spoken: `${amount}, plus ${unknownCostsLabel(entry.unknownCount)}`,
  };
}

/**
 * What one entry cost the participant, for its details screen: the known amount on its own, and
 * a separate note naming the amounts answered "I don't know". "$12.50 + not known" in one line
 * reads as if "not known" were part of the sum; splitting them says the $12.50 is what is known
 * and names what is missing. When nothing is known, the amount reads "Not known", not $0.00.
 */
export function paidSummary(
  cents: number,
  unknownItems: readonly string[],
): { amount: string; note: string | null } {
  if (unknownItems.length === 0) return { amount: formatCents(cents), note: null };
  if (cents === 0) {
    return {
      amount: 'Not known',
      note: `You answered "I don't know" for: ${unknownItems.join(', ')}`,
    };
  }
  return {
    amount: formatCents(cents),
    note: `plus ${unknownCostsLabel(unknownItems.length)}: ${unknownItems.join(', ')}`,
  };
}

const currency = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });

/** Formats whole cents for display: 1250 → "$12.50". */
export const formatCents = (cents: number) => currency.format(cents / 100);
