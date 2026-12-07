import { emptyVisitForm, localToday, visitFormSchema, type VisitFormValues } from '@/domain/visit';

// Tests run in Ontario time (jest/global-setup.js). Freeze "now" at 9:30 pm on 23 November
// 2026: it is already 24 November in UTC, exactly the case a UTC-based check gets wrong.
const EVENING = new Date('2026-11-24T02:30:00Z'); // 21:30 on 23 Nov in Toronto

beforeEach(() => jest.useFakeTimers({ now: EVENING }));
afterEach(() => jest.useRealTimers());

const form = (overrides: Partial<VisitFormValues>): VisitFormValues =>
  ({
    ...emptyVisitForm('primary'),
    visitType: 'Family Doctor',
    date: '11/20/2026',
    costCoverage: 'OHIP',
    timeOffWork: 'no',
    referred: 'no',
    hadExpenses: 'no',
    ...overrides,
  }) as VisitFormValues;

const errorsFor = (values: VisitFormValues, path: string) => {
  const r = visitFormSchema.safeParse(values);
  return r.success
    ? []
    : r.error.issues.filter((i) => i.path.join('.') === path).map((i) => i.message);
};

describe('localToday', () => {
  it("uses the phone's time zone, not UTC", () => {
    expect(EVENING.toISOString().slice(0, 10)).toBe('2026-11-24'); // UTC is already tomorrow
    expect(localToday()).toBe('2026-11-23');
  });
});

describe('visit date', () => {
  it('accepts today and earlier days', () => {
    expect(errorsFor(form({ date: '11/23/2026' }), 'date')).toEqual([]);
    expect(errorsFor(form({ date: '01/01/2025' }), 'date')).toEqual([]);
  });

  it('rejects a future date, including tomorrow in the evening', () => {
    expect(errorsFor(form({ date: '11/24/2026' }), 'date')).toEqual([
      "The visit date can't be in the future",
    ]);
    expect(errorsFor(form({ date: '01/01/2099' }), 'date')).toHaveLength(1);
  });
});

describe('referral appointment date', () => {
  const referral = (appointmentDate: string) =>
    form({ referred: 'yes', referredFor: 'X-ray', appointmentDate });

  it('may be in the past or the future, from the visit day on', () => {
    expect(errorsFor(referral('11/20/2026'), 'appointmentDate')).toEqual([]); // same day
    expect(errorsFor(referral('11/22/2026'), 'appointmentDate')).toEqual([]); // already happened
    expect(errorsFor(referral('01/15/2027'), 'appointmentDate')).toEqual([]); // upcoming
  });

  it('cannot be before the visit', () => {
    expect(errorsFor(referral('11/19/2026'), 'appointmentDate')).toEqual([
      "The appointment can't be before the visit",
    ]);
  });

  it('shows only the format error when the date is not valid', () => {
    expect(errorsFor(referral('02/30/2026'), 'appointmentDate')).toEqual(['Enter a valid date']);
  });
});
