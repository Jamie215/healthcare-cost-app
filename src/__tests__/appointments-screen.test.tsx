import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppointmentsProvider } from '@/api/appointments';
import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { VisitsProvider } from '@/api/visits';
import AppointmentDetails from '@/app/appointment/[id]';
import Appointments from '@/app/(tabs)/appointments';
import NewAppointment from '@/app/appointment/new';
import type { Appointment } from '@/domain/appointment';
import type { Visit } from '@/domain/visit';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: jest.fn(),
}));

// Tests run in Ontario time. Noon on 16 December 2026; setTimeout stays real for the forms.
beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 16, 12), doNotFake: ['setTimeout'] });
  jest.clearAllMocks();
  jest.mocked(useLocalSearchParams).mockReturnValue({});
});
afterEach(() => jest.useRealTimers());

// Fictional records.
const appointment: Appointment = {
  id: 'appointment-1',
  createdAt: '2026-12-01T12:00:00Z',
  category: 'rehab',
  visitType: 'Physiotherapist',
  place: 'Riverside Physiotherapy',
  date: '2026-12-18',
  time: '14:30',
};
const referralVisit: Visit = {
  id: 'visit-1',
  createdAt: '2026-12-01T12:00:00Z',
  category: 'primary',
  visitType: 'Family Doctor',
  date: '2026-12-01',
  referral: { test: 'MRI', appointmentDate: '2027-01-08' },
  expenses: [],
};

async function renderScreen(element: React.ReactElement, client: EmpowerClient) {
  await render(
    <EmpowerProvider client={client}>
      <VisitsProvider>
        <AppointmentsProvider>{element}</AppointmentsProvider>
      </VisitsProvider>
    </EmpowerProvider>,
  );
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

describe('Your appointments', () => {
  it('shows the error with Try again, and the list after it is pressed', async () => {
    const mock = createMockEmpowerClient({ appointments: [appointment] });
    const listAppointmentOutcomes = jest
      .fn<ReturnType<EmpowerClient['listAppointmentOutcomes']>, []>()
      .mockRejectedValueOnce(new Error('Could not reach EmPOWER'))
      .mockImplementation(() => mock.listAppointmentOutcomes());
    await renderScreen(<Appointments />, { ...mock, listAppointmentOutcomes });
    await screen.findByText('Could not reach EmPOWER');
    await press('Try again');
    expect(await screen.findByText('Riverside Physiotherapy')).toBeOnTheScreen();
    expect(screen.queryByText('Could not reach EmPOWER')).not.toBeOnTheScreen();
  });

  it('lists upcoming appointments, including referrals, soonest first', async () => {
    const client = createMockEmpowerClient({
      appointments: [appointment, { ...appointment, id: 'past', date: '2026-12-01' }],
      visits: [referralVisit],
    });
    await renderScreen(<Appointments />, client);
    const rows = await screen.findAllByRole('button', {
      name: /Opens the appointment|, (December|January)/,
    });
    // The explanation is only for an empty list.
    expect(screen.queryByText(/we'll remind you to record the visit/)).not.toBeOnTheScreen();
    expect(rows.map((r) => r.props.accessibilityLabel)).toEqual([
      'Physiotherapist, Riverside Physiotherapy, December 18, 2026 at 2:30 PM',
      'MRI, January 8, 2027',
    ]);
  });

  it('says when there are none', async () => {
    await renderScreen(<Appointments />, createMockEmpowerClient());
    expect(
      await screen.findByText(
        /You have no upcoming appointments. Add your healthcare appointments/,
      ),
    ).toBeOnTheScreen();
  });
});

describe('Add an appointment', () => {
  it('asks every question except the time', async () => {
    await renderScreen(<NewAppointment />, createMockEmpowerClient());
    await press('Save appointment');
    expect(await screen.findByText('Select the type of visit')).toBeOnTheScreen();
    expect(screen.getByText('Enter where the appointment is')).toBeOnTheScreen();
    expect(screen.getByText('Enter the date of the appointment')).toBeOnTheScreen();
    expect(screen.getByText(/^4\. Time \(optional\)/)).toBeOnTheScreen();
  });

  it('does not offer past days in the calendar', async () => {
    await renderScreen(<NewAppointment />, createMockEmpowerClient());
    await press('Choose date of appointment');
    expect(screen.getByRole('button', { name: 'Tuesday, December 15, 2026' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Wednesday, December 16, 2026' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled();
  });

  it('saves the appointment and opens it', async () => {
    const client = createMockEmpowerClient();
    await renderScreen(<NewAppointment />, client);
    await press('Type of visit');
    await fireEvent.press(await screen.findByText('Physiotherapist'));
    await fireEvent.changeText(screen.getByLabelText('Where is the appointment?'), 'Riverside');
    await fireEvent.changeText(screen.getByLabelText('Date of appointment'), '12182026');
    await fireEvent.changeText(screen.getByLabelText('Time'), '2:30 pm');
    await press('Save appointment');

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const [saved] = (await client.listAppointments()).appointments;
    expect(saved).toMatchObject({
      category: 'rehab',
      visitType: 'Physiotherapist',
      place: 'Riverside',
      date: '2026-12-18',
      time: '14:30',
    });
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/appointment/[id]',
      params: { id: saved!.id, added: '1' },
    });
  });

  it('records a moved appointment as a new one, and marks the old one moved', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ replaces: 'appointment-1' });
    const client = createMockEmpowerClient({ appointments: [appointment] });
    await renderScreen(<NewAppointment />, client);
    // Starts from the earlier details, without its date.
    expect(await screen.findByDisplayValue('Riverside Physiotherapy')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Date of appointment'), '12222026');
    await press('Save appointment');

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const { appointments } = await client.listAppointments();
    expect(appointments).toHaveLength(2);
    expect(appointments[0]).toEqual(appointment); // never changed
    expect(appointments[1]).toMatchObject({ date: '2026-12-22', replaces: 'appointment-1' });
    expect(await client.listAppointmentOutcomes()).toMatchObject([
      { appointmentRef: 'appointment-1', outcome: 'moved' },
    ]);
  });
});

describe('Appointment details', () => {
  const renderDetails = async (id: string, client: EmpowerClient) => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id });
    await renderScreen(<AppointmentDetails />, client);
  };

  it('logs the visit with the details filled in', async () => {
    await renderDetails('appointment-1', createMockEmpowerClient({ appointments: [appointment] }));
    expect(await screen.findByText('December 18, 2026 at 2:30 PM')).toBeOnTheScreen();
    // Saving a calendar file is offered in the browser only.
    expect(screen.queryByRole('button', { name: 'Add to calendar' })).toBeNull();
    await press('Record visit costs');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/visit/[category]',
      params: {
        appointment: 'appointment-1',
        date: '2026-12-18',
        place: 'Riverside Physiotherapy',
        category: 'rehab',
        type: 'Physiotherapist',
      },
    });
  });

  it('opens the list of visit types for a referral, whose type is unknown', async () => {
    await renderDetails('referral:visit-1', createMockEmpowerClient({ visits: [referralVisit] }));
    expect(await screen.findByText(/From the referral you recorded/)).toBeOnTheScreen();
    await press('Record visit costs');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/visit',
      params: { appointment: 'referral:visit-1', date: '2027-01-08', place: '' },
    });
  });

  it('saves "It didn\'t happen" as an outcome, and still lets the visit be logged', async () => {
    const client = createMockEmpowerClient({ appointments: [appointment] });
    await renderDetails('appointment-1', client);
    await screen.findByText('Physiotherapist');
    await press("It didn't happen");
    expect(await screen.findByText("You said this appointment didn't happen.")).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'It moved to another date' })).toBeNull();
    expect(screen.getByRole('button', { name: 'I went: record visit costs' })).toBeOnTheScreen();
    expect((await client.listAppointments()).appointments).toEqual([appointment]);
  });

  it('opens the form for a new date when it moved', async () => {
    await renderDetails('appointment-1', createMockEmpowerClient({ appointments: [appointment] }));
    await screen.findByText('Physiotherapist');
    await press('It moved to another date');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/appointment/new',
      params: { replaces: 'appointment-1' },
    });
  });
});
