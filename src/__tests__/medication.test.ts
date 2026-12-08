import {
  emptyMedicationForm,
  medicationFormSchema,
  medicationSchema,
  medicationSummary,
  medicationTitle,
  newMedicationSchema,
  refillForm,
  toNewMedication,
  type Medication,
  type MedicationFormValues,
} from '@/domain/medication';

// Fictional answers.
const form = (overrides: Partial<MedicationFormValues> = {}): MedicationFormValues => ({
  ...emptyMedicationForm(),
  name: 'Aspirin',
  dose: '325',
  doseUnit: 'mg',
  pillsPerDose: '1',
  dosesPerDay: '2',
  days: '3',
  costTypes: ['OHIP'],
  ...overrides,
});

const errorPaths = (values: MedicationFormValues) => {
  const r = medicationFormSchema.safeParse(values);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('medication form rules', () => {
  it('accepts a complete medication', () => {
    expect(errorPaths(form())).toEqual([]);
  });

  it('requires every question except the dates', () => {
    expect(errorPaths(emptyMedicationForm())).toEqual([
      'name',
      'dose',
      'doseUnit',
      'pillsPerDose',
      'dosesPerDay',
      'days',
      'costTypes',
    ]);
  });

  it('does not ask how many days when it is taken daily', () => {
    expect(errorPaths(form({ days: '', takenDaily: true }))).toEqual([]);
    expect(errorPaths(form({ days: '1.5' }))).toEqual(['days']);
  });

  it('asks the out-of-pocket cost only when "Out of pocket" is chosen', () => {
    expect(errorPaths(form({ costTypes: ['Out of pocket'] }))).toEqual(['outOfPocket']);
    expect(errorPaths(form({ costTypes: ['Out of pocket'], outOfPocket: '0' }))).toEqual([]);
  });

  it('keeps "I don\'t know" apart from blank and from $0', () => {
    const paid = (o: Partial<MedicationFormValues>) => form({ costTypes: ['Out of pocket'], ...o });
    // Blank is still unanswered; "I don't know" is an answer.
    expect(errorPaths(paid({}))).toEqual(['outOfPocket']);
    expect(errorPaths(paid({ outOfPocketUnknown: true }))).toEqual([]);
    expect(toNewMedication(paid({ outOfPocketUnknown: true }), 'typed').outOfPocketCents).toBe(
      null,
    );
    expect(toNewMedication(paid({ outOfPocket: '0' }), 'typed').outOfPocketCents).toBe(0);
    // A saved "I don't know" reads back.
    expect(
      newMedicationSchema.safeParse({
        ...toNewMedication(paid({ outOfPocketUnknown: true }), 'typed'),
      }).success,
    ).toBe(true);
  });

  it('checks the optional dates when given', () => {
    expect(errorPaths(form({ startDate: '13/01/2026' }))).toEqual(['startDate']);
    expect(errorPaths(form({ startDate: '12/05/2026', endDate: '12/01/2026' }))).toEqual([
      'endDate',
    ]);
    expect(errorPaths(form({ startDate: '12/01/2026', endDate: '12/05/2026' }))).toEqual([]);
    // A slip in the year is caught; a medication started long ago or ending later is fine.
    expect(errorPaths(form({ startDate: '12/01/1026' }))).toEqual(['startDate']);
    expect(errorPaths(form({ endDate: '12/31/1999' }))).toEqual(['endDate']);
    expect(errorPaths(form({ startDate: '03/15/2012', endDate: '12/31/2099' }))).toEqual([]);
  });

  it('does not accept a dose of zero', () => {
    expect(errorPaths(form({ dose: '0' }))).toEqual(['dose']);
  });
});

describe('toNewMedication', () => {
  it('saves numbers, ISO dates and the out-of-pocket cost in cents', () => {
    const saved = toNewMedication(
      form({
        costTypes: ['Out of pocket', 'OHIP'],
        outOfPocket: '12,5',
        startDate: '12/01/2026',
      }),
      'typed',
    );
    expect(saved).toEqual({
      name: 'Aspirin',
      dose: 325,
      doseUnit: 'mg',
      pillsPerDose: 1,
      dosesPerDay: 2,
      days: 3,
      takenDaily: false,
      startDate: '2026-12-01',
      endDate: undefined,
      // In the list's own order.
      costTypes: ['OHIP', 'Out of pocket'],
      outOfPocketCents: 1250,
      source: 'typed',
    });
    expect(newMedicationSchema.safeParse(saved).success).toBe(true);
  });

  it('drops hidden answers', () => {
    const saved = toNewMedication(
      form({ takenDaily: true, days: '3', costTypes: ['OHIP'], outOfPocket: '5' }),
      'label',
    );
    expect(saved.days).toBeUndefined();
    expect(saved.outOfPocketCents).toBeUndefined();
  });
});

describe('medication display', () => {
  const saved: Medication = medicationSchema.parse({
    ...toNewMedication(form({ pillsPerDose: '1.5' }), 'typed'),
    id: 'medication-1',
    createdAt: '2026-12-01T12:00:00.000Z',
  });

  it('names and summarizes it as the prototype does', () => {
    expect(medicationTitle(saved)).toBe('Aspirin 325 mg');
    expect(medicationSummary(saved)).toBe('1.5 pill/dose, 975 mg/day, 3 days');
    expect(medicationSummary({ ...saved, takenDaily: true, days: undefined })).toMatch(
      /taken daily$/,
    );
  });

  it('starts a refill from the earlier details, with new dates and costs', () => {
    expect(refillForm({ ...saved, startDate: '2026-12-01', outOfPocketCents: 500 })).toEqual({
      ...emptyMedicationForm(),
      name: 'Aspirin',
      dose: '325',
      doseUnit: 'mg',
      pillsPerDose: '1.5',
      dosesPerDay: '2',
      days: '3',
      takenDaily: false,
    });
  });
});
