import {
  caregivingSchema,
  checkinEmploymentSchema,
  CHECKIN_INTERVAL_DAYS,
  emptyAssistance,
  emptyTimeOff,
  intakeEmploymentSchema,
  isDue,
  livingSchema,
  assistanceSchema,
  toIntakeAnswers,
  type Questionnaire,
} from '@/domain/questionnaire';
import { CAREGIVING_ROLES, LIVING_STATUSES } from '@/data/questionnaire-options';

/** The field paths a schema complains about, such as ["timeOff.days", "income"]. */
const problems = (schema: { safeParse: (v: unknown) => any }, value: unknown): string[] =>
  schema.safeParse(value).error?.issues.map((i: { path: unknown[] }) => i.path.join('.')) ?? [];

describe('intake, employment', () => {
  it('starts unanswered and asks every visible question', () => {
    expect(problems(intakeEmploymentSchema, {})).toEqual(['employed', 'income']);
    expect(
      problems(intakeEmploymentSchema, { employed: 'yes', income: 'Prefer not to answer' }),
    ).toEqual(['status', 'occupation']);
    expect(
      problems(intakeEmploymentSchema, {
        employed: 'yes',
        status: 'Other',
        occupation: 'Baker',
        income: 'Prefer not to answer',
      }),
    ).toEqual(['otherStatus']);
    expect(
      problems(intakeEmploymentSchema, { employed: 'no', income: 'Prefer not to answer' }),
    ).toEqual(['retired']);
  });

  it('drops answers to questions that were hidden later', () => {
    // Answered Yes and an occupation, then changed to No.
    expect(
      toIntakeAnswers({
        employed: 'no',
        retired: 'yes',
        status: 'Employed full-time',
        occupation: 'Baker',
        income: 'Prefer not to answer',
      }),
    ).toEqual({ employed: false, retired: true, income: 'Prefer not to answer' });
  });
});

describe('time off', () => {
  const employment = (timeOff: object) => ({
    changed: 'no',
    income: 'Prefer not to answer',
    timeOff: { ...emptyTimeOff(), ...timeOff },
  });

  it('needs days and hours, or None', () => {
    expect(problems(checkinEmploymentSchema, employment({}))).toEqual([
      'timeOff.days',
      'timeOff.hours',
    ]);
    expect(problems(checkinEmploymentSchema, employment({ none: true }))).toEqual([]);
    // Zero is an answer, not a blank.
    expect(problems(checkinEmploymentSchema, employment({ days: '0', hours: '0' }))).toEqual([]);
  });

  it('takes whole days and hours with up to two decimals', () => {
    expect(problems(checkinEmploymentSchema, employment({ days: '1.5', hours: '2.25' }))).toEqual([
      'timeOff.days',
    ]);
  });
});

describe('caregiving', () => {
  it('asks for a date of change that is not in the future', () => {
    const value = { role: CAREGIVING_ROLES[2], reason: 'Moved', changeDate: '01/01/2999' };
    expect(problems(caregivingSchema, value)).toEqual(['changeDate']);
    expect(problems(caregivingSchema, { ...value, changeDate: '02/30/2026' })).toEqual([
      'changeDate',
    ]);
    expect(problems(caregivingSchema, { ...value, changeDate: '10/01/1026' })).toEqual([
      'changeDate',
    ]);
    expect(problems(caregivingSchema, { ...value, changeDate: '10/01/2026' })).toEqual([]);
  });
});

describe('assistance', () => {
  it('asks the hours only for ticked activities', () => {
    const value = { ...emptyAssistance(), received: 'yes', activities: ['Housework'] };
    expect(problems(assistanceSchema, value)).toEqual(['details.8.hours', 'details.8.workHours']);
    expect(problems(assistanceSchema, { ...value, activities: [] })).toEqual(['activities']);
    expect(problems(assistanceSchema, { ...emptyAssistance(), received: 'no' })).toEqual([]);
  });
});

describe('living', () => {
  const changed = { changed: 'yes', kneeRelated: 'no', changeDate: '10/01/2026' };

  it('asks funding and the monthly charge for hired assistance', () => {
    expect(problems(livingSchema, { ...changed, status: LIVING_STATUSES[1] })).toEqual([
      'funding',
      'monthlyCharge',
    ]);
  });

  it('asks the type of supportive housing', () => {
    expect(problems(livingSchema, { ...changed, status: LIVING_STATUSES[4] })).toEqual([
      'assistedLivingType',
    ]);
  });
});

describe('isDue', () => {
  const now = new Date('2026-12-04T12:00:00Z');
  const done = (kind: 'intake' | 'checkin', daysAgo: number) =>
    ({
      kind,
      submittedAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
    }) as Questionnaire;

  it('asks for the intake until it is done', () => {
    expect(isDue('intake', [], now)).toBe(true);
    expect(isDue('intake', [done('intake', 400)], now)).toBe(false);
  });

  it('does not ask for the check-in before the intake is done', () => {
    expect(isDue('checkin', [], now)).toBe(false);
    // Even with an old check-in on record, the intake still comes first.
    expect(isDue('checkin', [done('checkin', 400)], now)).toBe(false);
  });

  it(`asks for the first check-in ${CHECKIN_INTERVAL_DAYS} days after the intake`, () => {
    expect(isDue('checkin', [done('intake', 1)], now)).toBe(false);
    expect(isDue('checkin', [done('intake', CHECKIN_INTERVAL_DAYS - 1)], now)).toBe(false);
    expect(isDue('checkin', [done('intake', CHECKIN_INTERVAL_DAYS)], now)).toBe(true);
  });

  it(`asks for the check-in again ${CHECKIN_INTERVAL_DAYS} days after the last one`, () => {
    const intake = done('intake', 400);
    expect(isDue('checkin', [intake, done('checkin', CHECKIN_INTERVAL_DAYS - 1)], now)).toBe(false);
    expect(
      isDue('checkin', [intake, done('checkin', 200), done('checkin', CHECKIN_INTERVAL_DAYS)], now),
    ).toBe(true);
    expect(isDue('checkin', [intake, done('checkin', 200), done('checkin', 5)], now)).toBe(false);
  });

  it('never asks for both at once', () => {
    for (const saved of [[], [done('intake', 400)], [done('checkin', 400)]]) {
      expect(isDue('intake', saved, now) && isDue('checkin', saved, now)).toBe(false);
    }
  });
});
