import { paidSummary, visitUnknownItems } from '@/domain/costs';
import {
  medicationDetails,
  medicationHeading,
  visitDetails,
  visitHeading,
  type DetailSection,
} from '@/domain/entry-details';
import type { Medication } from '@/domain/medication';
import type { Visit } from '@/domain/visit';

// Fictional records.
const base = { id: 'visit-1', createdAt: '2026-12-01T12:00:00Z', expenses: [] };

/** The answers of one section as { label: value }, for short assertions. */
const section = (sections: DetailSection[], title: string) =>
  Object.fromEntries(sections.find((s) => s.title === title)!.rows.map((r) => [r.label, r.value]));
const labels = (sections: DetailSection[], title: string) =>
  sections.find((s) => s.title === title)!.rows.map((r) => r.label);

describe('visitDetails', () => {
  it('lists only the questions the visit type asks, in the form order', () => {
    const visit: Visit = {
      ...base,
      category: 'pharmacy',
      visitType: 'Pharmacy',
      date: '2026-12-01',
    };
    expect(labels(visitDetails(visit), 'Visit details')).toEqual([
      'Did you have any tests/imaging done?',
    ]);
  });

  it('reads a question asked without a saved follow-up as No', () => {
    const visit: Visit = {
      ...base,
      category: 'hospital',
      visitType: 'Emergency Care',
      date: '2026-12-01',
      hospitalName: 'Fictional General Hospital',
      reason: 'Fall',
    };
    expect(section(visitDetails(visit), 'Visit details')).toEqual({
      'Reason for visit': 'Fall',
      'Were you admitted overnight?': 'No',
      'Did you have any tests/imaging done?': 'No',
      'Did you take any time off paid employment for this visit?': 'No',
    });
  });

  it('shows the follow-ups after Yes, and the knee questions as Yes or No', () => {
    const visit: Visit = {
      ...base,
      category: 'hospital',
      visitType: 'Hospital',
      date: '2026-11-20',
      hospitalName: 'Fictional General Hospital',
      reason: 'Surgery',
      hospitalStay: {
        admissionDate: '2026-11-20',
        dischargeDate: '2026-11-23',
        dischargeTo: 'Home',
      },
      test: { test: 'X-ray', kneeRelated: true },
      timeOffWorkHours: 1.5,
    };
    const details = section(visitDetails(visit), 'Visit details');
    expect(details['Discharge date']).toBe('November 23, 2026');
    expect(details['Major surgery/procedure if any']).toBe('Not given');
    expect(details['Tests/procedure done']).toBe('X-ray');
    expect(details['Test/imaging was related to knee replacement']).toBe('Yes');
    expect(details['Number of hours off paid employment']).toBe('1.5 hours');
  });

  it('shows the cost of a visit, or Not known, never $0', () => {
    const visit = (visitCostCents: number | null): Visit => ({
      ...base,
      category: 'clinic',
      visitType: 'Pain Management Clinic',
      date: '2026-12-01',
      costCoverage: 'Out of pocket',
      visitCostCents,
    });
    const cost = (v: Visit) =>
      section(visitDetails(v), 'Visit details')['How much did you pay for this visit?'];
    expect(cost(visit(4000))).toBe('$40.00');
    expect(cost(visit(null))).toBe('Not known');
    expect(section(visitDetails(visit(4000)), 'Visit details')).toMatchObject({
      'Type of cost': 'Out of pocket',
      'Visit was related to knee replacement': 'No',
    });
  });

  it('lists each expense, Not known for "I don\'t know", and None when there were none', () => {
    const visit: Visit = {
      ...base,
      category: 'pharmacy',
      visitType: 'Pharmacy',
      date: '2026-12-01',
      expenses: [
        { type: 'Parking', amountCents: 1250 },
        { type: 'Meal', amountCents: null },
      ],
    };
    expect(section(visitDetails(visit), 'Expenses')).toEqual({
      Parking: '$12.50',
      Meal: 'Not known',
    });
    expect(section(visitDetails({ ...visit, expenses: [] }), 'Expenses')).toEqual({
      'Other expenses': 'None',
    });
  });

  it('shows help from a relative or friend, or None', () => {
    const visit: Visit = {
      ...base,
      category: 'pharmacy',
      visitType: 'Pharmacy',
      date: '2026-12-01',
    };
    expect(section(visitDetails(visit), 'Help from a relative or friend')).toEqual({
      'Help from a relative or friend': 'None',
    });
    expect(
      section(
        visitDetails({ ...visit, assistance: { hours: 1, workHours: 0.25 } }),
        'Help from a relative or friend',
      ),
    ).toEqual({
      'Number of hours of assistance': '1 hour',
      'Number of hours off paid employment': '0.25 hours',
    });
  });
});

describe('medicationDetails', () => {
  const medication: Medication = {
    id: 'med-1',
    createdAt: '2026-12-01T12:00:00Z',
    name: 'Aspirin',
    dose: 325,
    doseUnit: 'mg',
    pillsPerDose: 1,
    dosesPerDay: 2,
    days: 3,
    takenDaily: false,
    startDate: '2026-12-01',
    costTypes: ['Private insurance', 'Out of pocket'],
    outOfPocketCents: 899,
    source: 'typed',
  };

  it('lists the answers, with Not given for blank optional dates', () => {
    expect(section(medicationDetails(medication), 'Medication details')).toEqual({
      'Pills per dose': '1',
      'Doses per day': '2',
      'How many days?': '3 days',
      'Start date': 'December 1, 2026',
      'End date': 'Not given',
      'Type of cost': 'Private insurance, Out of pocket',
      'Out-of-pocket cost for this medication': '$8.99',
      Entered: 'Typed in',
    });
  });

  it('says Taken daily instead of a number of days', () => {
    const details = section(
      medicationDetails({ ...medication, takenDaily: true, days: undefined }),
      'Medication details',
    );
    expect(details['How long']).toBe('Taken daily');
    expect(details).not.toHaveProperty('How many days?');
  });

  it('shows Not known for "I don\'t know", and no cost row when not paid out of pocket', () => {
    const unknown = section(
      medicationDetails({ ...medication, outOfPocketCents: null }),
      'Medication details',
    );
    expect(unknown['Out-of-pocket cost for this medication']).toBe('Not known');
    const covered = section(
      medicationDetails({ ...medication, costTypes: ['OHIP'], outOfPocketCents: undefined }),
      'Medication details',
    );
    expect(covered).not.toHaveProperty('Out-of-pocket cost for this medication');
  });
});

describe('paidSummary', () => {
  it('shows the amount alone when everything is known', () => {
    expect(paidSummary(1250, [])).toEqual({ amount: '$12.50', note: null });
  });

  it('keeps the known amount apart from the costs not known, and names them', () => {
    expect(paidSummary(1250, ['Meal'])).toEqual({
      amount: '$12.50',
      note: 'plus 1 cost not known: Meal',
    });
    expect(paidSummary(1250, ['Cost of visit', 'Meal']).note).toBe(
      'plus 2 costs not known: Cost of visit, Meal',
    );
  });

  it('says Not known, not $0.00, when no amount is known', () => {
    expect(paidSummary(0, ['Medication cost'])).toEqual({
      amount: 'Not known',
      note: 'You answered "I don\'t know" for: Medication cost',
    });
  });
});

describe('visitUnknownItems', () => {
  it('names the cost of the visit and each expense answered "I don\'t know"', () => {
    const visit: Visit = {
      ...base,
      category: 'clinic',
      visitType: 'Pain Management Clinic',
      date: '2026-12-01',
      costCoverage: 'Out of pocket',
      visitCostCents: null,
      expenses: [
        { type: 'Parking', amountCents: 1250 },
        { type: 'Meal', amountCents: null },
      ],
    };
    expect(visitUnknownItems(visit)).toEqual(['Cost of visit', 'Meal']);
  });
});

describe('the top of an entry', () => {
  const visit: Visit = { ...base, category: 'pharmacy', visitType: 'Pharmacy', date: '2026-12-01' };

  it('does not repeat the type when it is the title', () => {
    expect(visitHeading(visit)).toEqual({ title: 'Pharmacy', subtitle: 'December 1, 2026' });
  });

  it('titles a hospital visit by the hospital, and lists the name only when missing', () => {
    const hospital: Visit = {
      ...visit,
      category: 'hospital',
      visitType: 'Emergency Care',
      hospitalName: 'Fictional General Hospital',
    };
    expect(visitHeading(hospital)).toEqual({
      title: 'Fictional General Hospital',
      subtitle: 'Emergency Care · December 1, 2026',
    });
    expect(section(visitDetails(hospital), 'Visit details')).not.toHaveProperty('Name of hospital');
    const { hospitalName: _, ...unnamed } = hospital;
    expect(section(visitDetails(unnamed), 'Visit details')['Name of hospital']).toBe('Not given');
  });

  it('gives a medication its name and dose, and the entry day only without a start date', () => {
    const medication: Medication = {
      id: 'med-1',
      createdAt: '2026-12-01T12:00:00Z',
      name: 'Aspirin',
      dose: 325,
      doseUnit: 'mg',
      pillsPerDose: 1,
      dosesPerDay: 1,
      takenDaily: true,
      costTypes: ['OHIP'],
      source: 'typed',
    };
    expect(medicationHeading(medication, '2026-12-01')).toEqual({
      title: 'Aspirin 325 mg',
      subtitle: 'Medication · entered December 1, 2026',
    });
    expect(
      medicationHeading({ ...medication, startDate: '2026-11-15' }, '2026-11-15').subtitle,
    ).toBe('Medication');
  });
});
