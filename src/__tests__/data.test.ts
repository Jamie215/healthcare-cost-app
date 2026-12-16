import { ONTARIO_HOSPITALS } from '@/data/hospitals';
import { MEDICATION_SUGGESTIONS } from '@/data/medications';
import { searchHospitals, searchMedications, searchVisitTypes } from '@/data/search';
import { formatDateTyping, isoToTyped, typedToIso } from '@/domain/dates';
import {
  costEntries,
  entryAmountParts,
  totalAmountParts,
  formatCents,
  summarizeCosts,
  thisMonthCents,
  thisMonthUnknownCount,
  unknownCostsLabel,
  visitTotalCents,
} from '@/domain/costs';
import type { Medication } from '@/domain/medication';
import type { Visit } from '@/domain/visit';

describe('ported prototype data', () => {
  it('keeps the 51 Ontario hospitals and 25 medications', () => {
    expect(ONTARIO_HOSPITALS).toHaveLength(51);
    expect(MEDICATION_SUGGESTIONS).toHaveLength(25);
  });
});

describe('searchHospitals', () => {
  it('waits for two characters', () => {
    expect(searchHospitals('t')).toEqual([]);
  });

  it('matches names, cities and aliases', () => {
    expect(searchHospitals('toronto general')[0]?.name).toBe('Toronto General Hospital');
    expect(searchHospitals('UHN TWH')[0]?.name).toBe('Toronto Western Hospital');
    expect(searchHospitals('vaughan').map((h) => h.name)).toContain('Cortellucci Vaughan Hospital');
  });
});

describe('searchMedications', () => {
  it('filters by brand or generic name', () => {
    expect(searchMedications('advil')).toEqual(['Ibuprofen (Advil)']);
    expect(searchMedications('methotrexate')).toEqual(['Rheumatrex (Methotrexate)']);
  });
});

describe('summarizeCosts', () => {
  const visit = (cents: number[], hours?: number): Visit => ({
    id: String(Math.random()),
    category: 'primary',
    visitType: 'Family Doctor',
    date: '2026-11-01',
    costCoverage: 'OHIP',
    timeOffWorkHours: hours,
    expenses: cents.map((amountCents) => ({ type: 'Parking', amountCents })),
    createdAt: '',
  });

  it('adds expenses and hours off work', () => {
    expect(summarizeCosts([visit([1250, 400]), visit([], 3)])).toEqual({
      totalExpenseCents: 1650,
      unknownCount: 0,
      visitCount: 2,
      medicationCount: 0,
      hoursOffWork: 3,
    });
  });

  it('adds hours exactly, without floating-point noise', () => {
    // In plain JavaScript, 0.1 + 0.2 is 0.30000000000000004.
    expect(summarizeCosts([visit([], 0.1), visit([], 0.2)]).hoursOffWork).toBe(0.3);
  });

  it('totals and formats cents', () => {
    expect(visitTotalCents(visit([10, 20]))).toBe(30);
    // A specialty clinic visit's own cost counts only when the participant paid it.
    expect(
      visitTotalCents({ ...visit([10]), visitCostCents: 7500, costCoverage: 'Out of pocket' }),
    ).toBe(7510);
    expect(visitTotalCents({ ...visit([10]), visitCostCents: 7500, costCoverage: 'OHIP' })).toBe(
      10,
    );
    expect(
      visitTotalCents({ ...visit([10]), visitCostCents: 7500, costCoverage: 'Private insurance' }),
    ).toBe(10);
    expect(formatCents(1250)).toBe('$12.50');
    expect(formatCents(30)).toBe('$0.30');
  });
});

describe('"I don\'t know" amounts', () => {
  const visit: Visit = {
    id: 'v',
    category: 'clinic',
    visitType: 'Sleep Disorder Clinic',
    date: '2026-12-02',
    costCoverage: 'Out of pocket',
    visitCostCents: null,
    expenses: [
      { type: 'Parking', amountCents: 500 },
      { type: 'Meal', amountCents: null },
    ],
    createdAt: '',
  };

  it('leaves them out of totals and counts them instead', () => {
    expect(visitTotalCents(visit)).toBe(500);
    expect(summarizeCosts([visit])).toMatchObject({ totalExpenseCents: 500, unknownCount: 2 });
    const entries = costEntries([visit], []);
    expect(thisMonthCents(entries, new Date(2026, 11, 4))).toBe(500);
    expect(thisMonthUnknownCount(entries, new Date(2026, 11, 4))).toBe(2);
    expect(thisMonthUnknownCount(entries, new Date(2027, 0, 4))).toBe(0);
  });

  it('shows them in words, never as $0', () => {
    expect(entryAmountParts({ cents: 500, unknownCount: 0 })).toEqual({
      amount: '$5.00',
      note: null,
      spoken: '$5.00',
    });
    expect(entryAmountParts({ cents: 500, unknownCount: 1 })).toEqual({
      amount: '$5.00',
      note: '+1 not known',
      spoken: '$5.00, plus 1 cost not known',
    });
    expect(entryAmountParts({ cents: 0, unknownCount: 2 })).toEqual({
      amount: 'Not known',
      note: null,
      spoken: 'cost not known',
    });
    expect(entryAmountParts({ cents: 0, unknownCount: 0 }).amount).toBe('$0.00');
    expect(totalAmountParts(1250, 0)).toEqual({
      amount: '$12.50',
      footnote: null,
      spoken: '$12.50',
    });
    expect(totalAmountParts(1250, 2)).toEqual({
      amount: '$12.50*',
      footnote: "* Costs you didn't know aren't included in this total.",
      spoken: "$12.50, not including costs you didn't know",
    });
    expect(unknownCostsLabel(1)).toBe('1 cost not known');
    expect(unknownCostsLabel(2)).toBe('2 costs not known');
  });
});

describe('thisMonthCents', () => {
  const on = (date: string, amountCents: number): Visit => ({
    id: date,
    category: 'pharmacy',
    visitType: 'Pharmacy',
    date,
    costCoverage: 'Out of pocket',
    expenses: [{ type: 'Parking', amountCents }],
    createdAt: '',
  });

  it('adds up only visits in the current month', () => {
    const visits = [
      on('2026-12-01', 100),
      on('2026-12-31', 200),
      on('2026-11-30', 400),
      on('2025-12-15', 800),
    ];
    expect(thisMonthCents(costEntries(visits, []), new Date(2026, 11, 4))).toBe(300);
  });

  it('counts a medication on its start date, or else the day it was entered', () => {
    const medication = (o: Partial<Medication>): Medication => ({
      id: String(Math.random()),
      name: 'Aspirin',
      dose: 325,
      doseUnit: 'mg',
      pillsPerDose: 1,
      dosesPerDay: 1,
      takenDaily: true,
      costTypes: ['Out of pocket'],
      outOfPocketCents: 1000,
      source: 'typed',
      createdAt: '2026-12-02T15:00:00.000Z',
      ...o,
    });
    const entries = costEntries(
      [on('2026-12-01', 100)],
      [
        medication({}),
        medication({ startDate: '2026-11-20' }),
        medication({ costTypes: ['OHIP'], outOfPocketCents: undefined }),
      ],
    );
    expect(entries.map((e) => e.date)).toEqual([
      '2026-12-02',
      '2026-12-02',
      '2026-12-01',
      '2026-11-20',
    ]);
    expect(entries[0]).toMatchObject({ kind: 'medication', title: 'Aspirin 325 mg' });
    // The OHIP-covered one costs the participant nothing.
    expect(thisMonthCents(entries, new Date(2026, 11, 4))).toBe(1100);
  });
});

describe('typed dates', () => {
  it('adds the slashes and keeps at most eight digits', () => {
    expect(formatDateTyping('1')).toBe('1');
    expect(formatDateTyping('11')).toBe('11');
    expect(formatDateTyping('110')).toBe('11/0');
    // Deleting the slash after "11/" leaves "11", not "11/" again.
    expect(formatDateTyping('11/')).toBe('11');
    expect(formatDateTyping('11/03/20261')).toBe('11/03/2026');
    expect(formatDateTyping('11-03-2026')).toBe('11/03/2026');
  });

  it('converts between MM/DD/YYYY and YYYY-MM-DD', () => {
    expect(typedToIso('11/03/2026')).toBe('2026-11-03');
    expect(typedToIso('11/3/2026')).toBeNull();
    expect(isoToTyped('2026-11-03')).toBe('11/03/2026');
  });
});

describe('searchVisitTypes', () => {
  const names = (q: string) => searchVisitTypes(q).flatMap((g) => g.types);

  it('lists every type, by group, when nothing is typed', () => {
    expect(searchVisitTypes('')).toHaveLength(7);
  });

  it('matches part of a type name', () => {
    expect(names('ther')).toEqual([
      'Massage Therapist',
      'Occupational Therapist',
      'Physiotherapist',
    ]);
  });

  it('lists a whole group from five letters of its heading', () => {
    expect(names('rehab')).toEqual([
      'Chiropractor',
      'Massage Therapist',
      'Occupational Therapist',
      'Physiotherapist',
    ]);
    expect(names('hospital')).toEqual(['Emergency Care', 'Hospital']);
  });

  it('ignores capitals and accents', () => {
    expect(names('ÉMERGENCY')).toEqual(['Emergency Care']);
  });

  it('finds types by everyday words', () => {
    expect(names('GP')).toEqual(['Family Doctor']);
    expect(names('er')).toContain('Emergency Care');
    expect(names('physical therapy')).toEqual(['Physiotherapist']);
    expect(names('dietitian')).toEqual(['Nutrition Clinic']);
    expect(names('orthopaedic')).toEqual(['Surgeon']);
    expect(names('PSW')).toEqual(['Home Care or Community Nurse (CCAC)']);
  });
});
