import { emptyVisitForm, toNewVisit, visitFormSchema, type VisitFormValues } from '@/domain/visit';

const base = (overrides: Partial<VisitFormValues> = {}): VisitFormValues =>
  ({
    ...emptyVisitForm('primary'),
    visitType: 'Family Doctor',
    date: '11/02/2026',
    reason: 'Knee check-up',
    timeOffWork: 'no',
    referred: 'no',
    hadExpenses: 'no',
    assisted: 'no',
    ...overrides,
  }) as VisitFormValues;

const errorPaths = (values: VisitFormValues) => {
  const r = visitFormSchema.safeParse(values);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('visit form rules', () => {
  it('accepts a complete family doctor visit', () => {
    expect(errorPaths(base())).toEqual([]);
  });

  it('requires every visible question', () => {
    const paths = errorPaths(emptyVisitForm('primary') as VisitFormValues);
    expect(paths).toEqual(
      expect.arrayContaining([
        'date',
        'reason',
        'referred',
        'timeOffWork',
        'hadExpenses',
        'assisted',
      ]),
    );
    // Primary care doesn't ask the type of cost; that's for clinic and other visits.
    expect(paths).not.toContain('costCoverage');
  });

  it('only requires follow-ups after Yes', () => {
    expect(errorPaths(base({ timeOffWork: 'yes' }))).toContain('timeOffWorkHours');
    expect(errorPaths(base({ assisted: 'yes' }))).toEqual(
      expect.arrayContaining(['assistanceHours', 'assistanceWorkHours']),
    );
    expect(errorPaths(base({ referred: 'yes' }))).toEqual(
      expect.arrayContaining(['referredFor', 'appointmentDate']),
    );
    expect(errorPaths(base({ hadExpenses: 'yes' }))).toContain('expenses');
  });

  it('does not ask pharmacy visits about paid employment', () => {
    const pharmacy = {
      ...emptyVisitForm('pharmacy'),
      date: '11/02/2026',
      testsDone: 'no',
      hadExpenses: 'no',
      assisted: 'no',
    } as VisitFormValues;
    expect(errorPaths(pharmacy)).toEqual([]);
  });

  it('requires a hospital name for hospital visits', () => {
    const hospital = {
      ...emptyVisitForm('hospital'),
      visitType: 'Hospital',
      date: '11/02/2026',
      reason: 'Fall',
      admitted: 'no',
      testsDone: 'no',
      timeOffWork: 'no',
      hadExpenses: 'no',
      assisted: 'no',
    } as VisitFormValues;
    expect(errorPaths(hospital)).toEqual(['hospitalName']);
  });

  it('asks each visit type only its own questions', () => {
    const hospital = errorPaths(emptyVisitForm('hospital', 'Hospital') as VisitFormValues);
    expect(hospital).toEqual(
      expect.arrayContaining(['hospitalName', 'reason', 'admitted', 'testsDone', 'timeOffWork']),
    );
    expect(hospital).not.toContain('referred');
    const specialist = errorPaths(emptyVisitForm('specialist') as VisitFormValues);
    expect(specialist).toEqual(expect.arrayContaining(['reason', 'location', 'referred']));
    const clinic = errorPaths(emptyVisitForm('clinic') as VisitFormValues);
    expect(clinic).toEqual(expect.arrayContaining(['costCoverage', 'timeOffWork']));
    expect(clinic).not.toContain('reason');
    // What was paid is asked only after Out of pocket.
    expect(clinic).not.toContain('visitCost');
    const paid = (costCoverage: VisitFormValues['costCoverage']) =>
      errorPaths({ ...emptyVisitForm('clinic'), costCoverage } as VisitFormValues);
    expect(paid('Out of pocket')).toContain('visitCost');
    expect(paid('OHIP')).not.toContain('visitCost');
    expect(paid('Private insurance')).not.toContain('visitCost');
  });

  it('checks hospital stay dates and the test after Yes', () => {
    const hospital = (o: Partial<VisitFormValues>) =>
      errorPaths({
        ...emptyVisitForm('hospital', 'Hospital'),
        date: '11/02/2026',
        hospitalName: 'Example Hospital',
        reason: 'Fall',
        admitted: 'no',
        testsDone: 'no',
        timeOffWork: 'no',
        hadExpenses: 'no',
        assisted: 'no',
        ...o,
      } as VisitFormValues);
    expect(hospital({ admitted: 'yes' })).toEqual([
      'admissionDate',
      'dischargeDate',
      'dischargeTo',
    ]);
    const stay = { admitted: 'yes', dischargeTo: 'Home' } as const;
    expect(hospital({ ...stay, admissionDate: '11/05/2026', dischargeDate: '11/03/2026' })).toEqual(
      ['dischargeDate'],
    );
    // The major surgery/procedure question is optional.
    expect(hospital({ ...stay, admissionDate: '11/02/2026', dischargeDate: '11/03/2026' })).toEqual(
      [],
    );
    expect(hospital({ testsDone: 'yes' })).toEqual(['testDone']);
  });

  it('treats an empty cost as unanswered, not zero', () => {
    const values = base({ hadExpenses: 'yes', expenses: [{ type: 'Parking', amount: '' }] });
    expect(errorPaths(values)).toContain('expenses.0.amount');
    const zero = base({ hadExpenses: 'yes', expenses: [{ type: 'Parking', amount: '0' }] });
    expect(errorPaths(zero)).toEqual([]);
  });

  it('rejects dates that are not on the calendar', () => {
    for (const date of ['02/30/2026', '02/31/2026', '04/31/2026', '13/01/2026', '00/10/2026']) {
      expect(errorPaths(base({ date }))).toContain('date');
    }
    expect(errorPaths(base({ date: '02/29/2024' }))).toEqual([]); // leap year
    expect(errorPaths(base({ date: '02/29/2025' }))).toContain('date');
  });

  it('accepts amounts with up to two decimal places', () => {
    const withAmount = (amount: string) =>
      errorPaths(base({ hadExpenses: 'yes', expenses: [{ type: 'Parking', amount }] }));
    for (const amount of ['12', '12.5', '12.50', '12.', '.5', ' 3 ', '12,50', ',5']) {
      expect(withAmount(amount)).toEqual([]);
    }
    for (const amount of ['12.505', '1,000', '$12', '-1', '.', 'abc', '1.2.3']) {
      expect(withAmount(amount)).toContain('expenses.0.amount');
    }
    expect(errorPaths(base({ timeOffWork: 'yes', timeOffWorkHours: '1.5' }))).toEqual([]);
    expect(errorPaths(base({ timeOffWork: 'yes', timeOffWorkHours: '1.255' }))).toContain(
      'timeOffWorkHours',
    );
  });

  it('saves comma decimals as numbers', () => {
    const saved = toNewVisit(
      base({
        timeOffWork: 'yes',
        timeOffWorkHours: '1,5',
        hadExpenses: 'yes',
        expenses: [{ type: 'Parking', amount: '12,5' }],
      }),
    );
    expect(saved.timeOffWorkHours).toBe(1.5);
    expect(saved.expenses).toEqual([{ type: 'Parking', amountCents: 1250 }]);
  });

  it('drops hidden follow-ups when saving', () => {
    const saved = toNewVisit(
      base({
        timeOffWork: 'no',
        timeOffWorkHours: '3',
        hadExpenses: 'no',
        expenses: [{ type: 'Meal', amount: '8' }],
      }),
    );
    expect(saved.timeOffWorkHours).toBeUndefined();
    expect(saved.expenses).toEqual([]);
  });

  it('saves the cost of a clinic visit in cents, with the type of cost', () => {
    const saved = toNewVisit({
      ...emptyVisitForm('clinic', 'Sleep Disorder Clinic'),
      date: '11/02/2026',
      visitCost: '75',
      costCoverage: 'Out of pocket',
      kneeRelated: true,
      timeOffWork: 'no',
      hadExpenses: 'no',
      assisted: 'yes',
      assistanceHours: '2',
      assistanceWorkHours: '0',
    } as VisitFormValues);
    expect(saved).toMatchObject({
      visitCostCents: 7500,
      costCoverage: 'Out of pocket',
      kneeRelated: true,
      assistance: { hours: 2, workHours: 0 },
    });
    expect(saved.reason).toBeUndefined();
  });

  it("doesn't save a cost of visit typed before changing to OHIP", () => {
    const saved = toNewVisit({
      ...emptyVisitForm('clinic', 'Sleep Disorder Clinic'),
      date: '11/02/2026',
      visitCost: '75',
      costCoverage: 'OHIP',
      timeOffWork: 'no',
      hadExpenses: 'no',
      assisted: 'no',
    } as VisitFormValues);
    expect(saved.costCoverage).toBe('OHIP');
    expect(saved.visitCostCents).toBeUndefined();
  });

  it('saves expense amounts as whole cents', () => {
    const saved = toNewVisit(
      base({
        hadExpenses: 'yes',
        expenses: [
          { type: 'Parking', amount: '12.50' },
          { type: 'Meal', amount: '4' },
        ],
      }),
    );
    expect(saved.expenses).toEqual([
      { type: 'Parking', amountCents: 1250 },
      { type: 'Meal', amountCents: 400 },
    ]);
  });

  it('saves "I don\'t know" as null, apart from blank and $0', () => {
    const expenses = (rows: VisitFormValues['expenses']) =>
      base({ hadExpenses: 'yes', expenses: rows });
    // Blank is unanswered; "I don't know" is an answer.
    expect(errorPaths(expenses([{ type: 'Parking', amount: '' }]))).toEqual(['expenses.0.amount']);
    expect(errorPaths(expenses([{ type: 'Parking', amount: '', unknown: true }]))).toEqual([]);
    // It still needs the type of expense.
    expect(errorPaths(expenses([{ type: '', amount: '', unknown: true }]))).toEqual([
      'expenses.0.type',
    ]);
    expect(
      toNewVisit(
        expenses([
          { type: 'Parking', amount: '', unknown: true },
          { type: 'Meal', amount: '0' },
        ]),
      ).expenses,
    ).toEqual([
      { type: 'Parking', amountCents: null },
      { type: 'Meal', amountCents: 0 },
    ]);
  });

  it('saves an unknown cost of visit as null', () => {
    const clinic = {
      ...emptyVisitForm('clinic', 'Sleep Disorder Clinic'),
      date: '11/02/2026',
      costCoverage: 'Out of pocket',
      timeOffWork: 'no',
      hadExpenses: 'no',
      assisted: 'no',
    } as VisitFormValues;
    expect(errorPaths(clinic)).toEqual(['visitCost']);
    expect(errorPaths({ ...clinic, visitCostUnknown: true })).toEqual([]);
    expect(toNewVisit({ ...clinic, visitCostUnknown: true }).visitCostCents).toBeNull();
  });
});
