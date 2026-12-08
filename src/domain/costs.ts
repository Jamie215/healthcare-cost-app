import type { VisitCategory } from '@/data/visit-types';

import { medicationTitle, type Medication } from './medication';
import { localToday, type Visit } from './visit';

export type CostSummary = {
  /** Costs of visits, their related expenses and medications, in whole cents. */
  totalExpenseCents: number;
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
  cents: number;
};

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
  (visit.costCoverage === 'Out of pocket' ? (visit.visitCostCents ?? 0) : 0) +
  sum(visit.expenses.map((e) => e.amountCents));

/** What the participant paid for a medication themselves, in cents (0 when covered). */
export const medicationCents = (m: Medication) => m.outOfPocketCents ?? 0;

/**
 * The day a medication counts on: its start date, or else the day it was entered (in the
 * phone's time zone, as for visits).
 */
export const medicationDate = (m: Medication) => m.startDate ?? localToday(new Date(m.createdAt));

/** Visits and medications as one list, newest first, for Recent Costs and the Costs tab. */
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
    })),
    ...medications.map((m) => ({
      id: m.id,
      kind: 'medication' as const,
      title: medicationTitle(m),
      date: medicationDate(m),
      cents: medicationCents(m),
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
  const month = localToday(now).slice(0, 7); // "2026-12"
  return sum(entries.filter((e) => e.date.startsWith(month)).map((e) => e.cents));
}

const currency = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });

/** Formats whole cents for display: 1250 → "$12.50". */
export const formatCents = (cents: number) => currency.format(cents / 100);
