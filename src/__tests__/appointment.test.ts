import {
  addDays,
  ALL_VISIT_TYPES,
  APPOINTMENT_VISIT_TYPES,
  appointmentFormSchema,
  appointmentItems,
  appointmentReminder,
  appointmentSchema,
  appointmentStatus,
  categoryOfType,
  dueAppointments,
  emptyAppointmentForm,
  formatTime,
  parseTime,
  referralRef,
  toNewAppointment,
  upcomingAppointments,
  type Appointment,
  type AppointmentFormValues,
  type AppointmentOutcome,
} from '@/domain/appointment';
import type { Visit } from '@/domain/visit';

// Tests run in Ontario time (jest/global-setup.js). Noon on 16 December 2026.
const NOW = new Date(2026, 11, 16, 12);
beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

// Fictional answers.
const form = (overrides: Partial<AppointmentFormValues> = {}): AppointmentFormValues => ({
  ...emptyAppointmentForm(),
  visitType: 'Physiotherapist',
  place: 'Riverside Physiotherapy',
  date: '12/18/2026',
  ...overrides,
});

const errors = (values: AppointmentFormValues) => {
  const r = appointmentFormSchema.safeParse(values);
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]));
};

const appointment = (overrides: Partial<Appointment> = {}): Appointment => ({
  id: 'appt-1',
  createdAt: '2026-12-01T12:00:00Z',
  category: 'rehab',
  visitType: 'Physiotherapist',
  place: 'Riverside Physiotherapy',
  date: '2026-12-16',
  ...overrides,
});

const outcome = (overrides: Partial<AppointmentOutcome>): AppointmentOutcome => ({
  id: 'outcome-1',
  appointmentRef: 'appt-1',
  outcome: 'didNotHappen',
  createdAt: '2026-12-02T12:00:00Z',
  ...overrides,
});

describe('appointment form rules', () => {
  it('accepts a complete appointment, with or without a time', () => {
    expect(errors(form())).toEqual({});
    expect(errors(form({ time: '2:30 PM' }))).toEqual({});
  });

  it('requires every question except the time', () => {
    expect(Object.keys(errors(emptyAppointmentForm()))).toEqual(['visitType', 'place', 'date']);
  });

  it('accepts today, but not the past', () => {
    expect(errors(form({ date: '12/16/2026' }))).toEqual({});
    expect(errors(form({ date: '12/15/2026' })).date).toBe("The appointment can't be in the past");
  });

  it('catches a slip in the year', () => {
    expect(errors(form({ date: '12/18/2062' })).date).toMatch(/within a year/);
  });

  it('rejects impossible dates and times', () => {
    expect(errors(form({ date: '02/30/2027' })).date).toBe('Enter a valid date');
    expect(errors(form({ time: '25:00' })).time).toBe('Enter a time like 2:30 PM');
  });

  it('saves the category with the type, and the time on a 24-hour clock', () => {
    expect(toNewAppointment(form({ time: '2:30 pm', place: ' Riverside ' }), 'appt-0')).toEqual({
      category: 'rehab',
      visitType: 'Physiotherapist',
      place: 'Riverside',
      date: '2026-12-18',
      time: '14:30',
      replaces: 'appt-0',
    });
  });

  it('starts a moved appointment from the one it replaces, without the date', () => {
    expect(emptyAppointmentForm(appointment({ time: '09:00' }))).toEqual({
      visitType: 'Physiotherapist',
      place: 'Riverside Physiotherapy',
      date: '',
      time: '',
    });
  });
});

describe('times', () => {
  it.each([
    ['2:30 PM', '14:30'],
    ['2:30pm', '14:30'],
    ['2 pm', '14:00'],
    ['12:15 a.m.', '00:15'],
    ['12 PM', '12:00'],
    ['14:30', '14:30'],
    ['9:05', '09:05'],
  ])('reads %s as %s', (typed, expected) => {
    expect(parseTime(typed)).toBe(expected);
  });

  it.each(['14', '13 PM', '9:60', 'noon', ''])('does not read %p', (typed) => {
    expect(parseTime(typed)).toBeNull();
  });

  it('shows times on a 12-hour clock', () => {
    expect(formatTime('14:30')).toBe('2:30 PM');
    expect(formatTime('00:05')).toBe('12:05 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');
  });
});

describe('visit types', () => {
  it('gives every type exactly one category', () => {
    for (const type of ALL_VISIT_TYPES) expect(categoryOfType(type)).toBeDefined();
    expect(new Set(ALL_VISIT_TYPES).size).toBe(ALL_VISIT_TYPES.length);
    expect(categoryOfType('Emergency Care')).toBe('hospital');
  });
});

describe('visit types arranged by appointment', () => {
  it('leaves out emergency care and walk-in clinics, and keeps every other type', () => {
    expect(APPOINTMENT_VISIT_TYPES).not.toContain('Emergency Care');
    expect(APPOINTMENT_VISIT_TYPES).not.toContain('Walk-In Clinic');
    expect(APPOINTMENT_VISIT_TYPES).toHaveLength(ALL_VISIT_TYPES.length - 2);
    expect(APPOINTMENT_VISIT_TYPES).toEqual(expect.arrayContaining(['Pharmacy', 'Hospital']));
  });

  it('does not accept a type that is not booked ahead', () => {
    expect(errors(form({ visitType: 'Emergency Care' })).visitType).toBe(
      'Select the type of visit',
    );
  });

  it('still reads an earlier appointment of any type', () => {
    expect(
      appointmentSchema.safeParse(
        appointment({ category: 'hospital', visitType: 'Emergency Care' }),
      ).success,
    ).toBe(true);
  });
});

describe('addDays', () => {
  it('crosses months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-12-02', -14)).toBe('2026-11-18');
  });
});

describe('status', () => {
  it('is planned until something is saved, then the latest outcome', () => {
    expect(appointmentStatus('appt-1', [])).toBe('planned');
    const outcomes = [
      outcome({ id: 'o2', outcome: 'logged', createdAt: '2026-12-03T12:00:00Z' }),
      outcome({ id: 'o1', outcome: 'didNotHappen', createdAt: '2026-12-02T12:00:00Z' }),
      outcome({ id: 'o3', appointmentRef: 'other', outcome: 'moved' }),
    ];
    expect(appointmentStatus('appt-1', outcomes)).toBe('logged');
  });
});

describe('reminders', () => {
  const visit: Visit = {
    id: 'visit-7',
    createdAt: '2026-12-01T12:00:00Z',
    category: 'primary',
    visitType: 'Family Doctor',
    date: '2026-12-01',
    referral: { test: 'MRI', appointmentDate: '2026-12-16' },
    expenses: [],
  };

  it('includes referral appointments from visits', () => {
    expect(appointmentItems([], [visit])).toEqual([
      { ref: referralRef('visit-7'), source: 'referral', title: 'MRI', date: '2026-12-16' },
    ]);
  });

  it("shows today's appointments, then recent ones nobody answered, newest first", () => {
    const items = appointmentItems(
      [
        appointment({ id: 'today-late', time: '15:00' }),
        appointment({ id: 'today-early', time: '09:00' }),
        appointment({ id: 'last-week', date: '2026-12-09' }),
        appointment({ id: 'yesterday', date: '2026-12-15' }),
        appointment({ id: 'too-old', date: '2026-12-01' }),
        appointment({ id: 'tomorrow', date: '2026-12-17' }),
        appointment({ id: 'answered', date: '2026-12-14' }),
      ],
      [],
    );
    const due = dueAppointments(items, [outcome({ appointmentRef: 'answered' })]);
    expect(due.map((d) => [d.ref, d.when])).toEqual([
      ['today-early', 'today'],
      ['today-late', 'today'],
      ['yesterday', 'past'],
      ['last-week', 'past'],
    ]);
  });

  it('lists planned appointments from today on, soonest first', () => {
    const items = appointmentItems(
      [
        appointment({ id: 'later', date: '2027-01-05' }),
        appointment({ id: 'moved', date: '2026-12-20' }),
        appointment({ id: 'past', date: '2026-12-10' }),
      ],
      [visit],
    );
    const upcoming = upcomingAppointments(items, [
      outcome({ appointmentRef: 'moved', outcome: 'moved' }),
    ]);
    expect(upcoming.map((u) => u.ref)).toEqual([referralRef('visit-7'), 'later']);
  });
});

describe('reminder wording', () => {
  const item = appointmentItems([appointment({ time: '14:30' })], [])[0]!;

  it("says what, where and when for today's appointment", () => {
    expect(appointmentReminder({ ...item, when: 'today' })).toEqual({
      title: 'Appointment today',
      description:
        'Physiotherapist at Riverside Physiotherapy at 2:30 PM. Afterwards, record the visit and its costs.',
      actionLabel: 'Record visit costs',
      didNotHappenLabel: "It didn't happen",
    });
  });

  it('asks about one that has passed', () => {
    expect(appointmentReminder({ ...item, date: '2026-12-10', when: 'past' })).toEqual({
      title: 'Did you go to your appointment?',
      description:
        'Physiotherapist at Riverside Physiotherapy, December 10, 2026 at 2:30 PM. If you went, record the visit and its costs.',
      actionLabel: 'Yes, record costs',
      didNotHappenLabel: "No, it didn't happen",
    });
  });

  it("keeps the prototype's wording for a referral today", () => {
    expect(
      appointmentReminder({
        ref: 'referral:visit-1',
        source: 'referral',
        title: 'MRI',
        date: '2026-12-16',
        when: 'today',
      }).title,
    ).toBe('Test/procedure appointment today');
  });
});
