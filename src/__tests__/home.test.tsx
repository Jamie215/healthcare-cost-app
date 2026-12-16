import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { AppointmentsProvider } from '@/api/appointments';
import { MedicationsProvider } from '@/api/medications';
import { QuestionnairesProvider } from '@/api/questionnaires';
import { VisitsProvider } from '@/api/visits';
import Home from '@/app/(tabs)/index';
import type { Appointment } from '@/domain/appointment';
import type { Questionnaire } from '@/domain/questionnaire';
import { localToday, type Visit } from '@/domain/visit';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useIsFocused: () => true,
}));

async function renderHome(client: EmpowerClient) {
  await render(
    <EmpowerProvider client={client}>
      <VisitsProvider>
        <MedicationsProvider>
          <QuestionnairesProvider>
            <AppointmentsProvider>
              <Home />
            </AppointmentsProvider>
          </QuestionnairesProvider>
        </MedicationsProvider>
      </VisitsProvider>
    </EmpowerProvider>,
  );
}

describe('Home', () => {
  it('shows the empty state when there are no entries', async () => {
    await renderHome(createMockEmpowerClient());
    expect(await screen.findByText(/You haven't added any costs yet/)).toBeOnTheScreen();
  });

  it('says when saved entries could not be shown', async () => {
    const client: EmpowerClient = {
      ...createMockEmpowerClient(),
      listVisits: async () => ({ visits: [], unreadable: 2 }),
    };
    await renderHome(client);
    expect(
      await screen.findByText(/2 saved entries couldn't be shown in the app\. They're still saved/),
    ).toBeOnTheScreen();
  });

  it('shows only the error, not the empty state, when loading fails', async () => {
    const client: EmpowerClient = {
      ...createMockEmpowerClient(),
      listVisits: () => Promise.reject(new Error('Could not reach EmPOWER')),
    };
    await renderHome(client);
    expect(await screen.findByText('Could not reach EmPOWER')).toBeOnTheScreen();
    expect(screen.queryByText(/You haven't added any costs yet/)).not.toBeOnTheScreen();
  });

  it('greets the participant by name', async () => {
    await renderHome(createMockEmpowerClient());
    expect(await screen.findByText(/^Good (morning|afternoon|evening), Alex$/)).toBeOnTheScreen();
  });

  it('asks which kind of cost in a sheet, then opens the visit types or medications', async () => {
    await renderHome(createMockEmpowerClient());
    const add = await screen.findByRole('button', { name: 'Add a cost' });
    await fireEvent.press(add);
    expect(screen.getByRole('header', { name: 'Add a cost' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Healthcare visit' }));
    expect(router.push).toHaveBeenCalledWith('/visit');
    // Choosing closes the sheet, so it isn't left over the next screen.
    expect(screen.queryByRole('header', { name: 'Add a cost' })).not.toBeOnTheScreen();
    await fireEvent.press(add);
    await fireEvent.press(screen.getByRole('button', { name: 'Medication' }));
    expect(router.push).toHaveBeenCalledWith('/medications');
  });

  it('closes the Add a cost sheet without choosing', async () => {
    await renderHome(createMockEmpowerClient());
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a cost' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('header', { name: 'Add a cost' })).not.toBeOnTheScreen();
  });

  // Fictional saved questionnaires; only the dates matter here.
  const done = (kind: 'intake' | 'checkin', daysAgo: number) =>
    ({
      id: `${kind}-${daysAgo}`,
      kind,
      submittedAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString(),
      answers: {},
    }) as unknown as Questionnaire;

  it('asks a new participant for the intake only, not the check-in', async () => {
    await renderHome(createMockEmpowerClient());
    await fireEvent.press(await screen.findByRole('button', { name: 'Start questionnaire' }));
    expect(router.push).toHaveBeenCalledWith('/intake');
    expect(screen.queryByText('3-Month Check-in')).not.toBeOnTheScreen();
  });

  it('asks for the check-in once it is due after the intake', async () => {
    await renderHome(createMockEmpowerClient({ questionnaires: [done('intake', 100)] }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Start check-in' }));
    expect(router.push).toHaveBeenCalledWith('/checkin');
    expect(screen.queryByText('Complete your intake questions')).not.toBeOnTheScreen();
  });

  it('hides a questionnaire once it is done, until the next check-in is due', async () => {
    await renderHome(
      createMockEmpowerClient({ questionnaires: [done('intake', 100), done('checkin', 10)] }),
    );
    await screen.findByText(/You haven't added any costs yet/);
    expect(screen.queryByText('Complete your intake questions')).not.toBeOnTheScreen();
    expect(screen.queryByText('3-Month Check-in')).not.toBeOnTheScreen();
  });

  it('shows no questionnaire reminders when they cannot be loaded', async () => {
    const client: EmpowerClient = {
      ...createMockEmpowerClient(),
      listQuestionnaires: () => Promise.reject(new Error('Could not reach EmPOWER')),
    };
    await renderHome(client);
    await screen.findByText(/You haven't added any costs yet/);
    expect(screen.queryByRole('button', { name: 'Start questionnaire' })).not.toBeOnTheScreen();
  });
});

describe('Home with entries', () => {
  // Fictional entries: one this month, one long ago.
  const visit = (id: string, date: string, amountCents: number): Visit => ({
    id,
    category: 'pharmacy',
    visitType: 'Pharmacy',
    date,
    costCoverage: 'Out of pocket',
    expenses: [{ type: 'Parking', amountCents }],
    createdAt: '',
  });
  const visits = [visit('1', localToday(), 1850), visit('2', '2020-01-15', 1200)];

  it('adds up only this month in Out-of-pocket costs this Month', async () => {
    await renderHome(createMockEmpowerClient({ visits }));
    const card = await screen.findByLabelText('Out-of-pocket costs this month');
    expect(card).toHaveTextContent(/\$18\.50/);
    expect(card).not.toHaveTextContent(/\$30\.50/);
  });

  it('lists recent costs with a readable date', async () => {
    await renderHome(createMockEmpowerClient({ visits }));
    expect(await screen.findByLabelText('Pharmacy, January 15, 2020, $12.00')).toBeOnTheScreen();
  });

  it('shows a cost not known under the amount, not joined to it', async () => {
    const withUnknown: Visit = {
      ...visit('3', '2020-01-10', 1250),
      expenses: [
        { type: 'Parking', amountCents: 1250 },
        { type: 'Meal', amountCents: null },
      ],
    };
    await renderHome(createMockEmpowerClient({ visits: [withUnknown] }));
    expect(
      await screen.findByLabelText('Pharmacy, January 10, 2020, $12.50, plus 1 cost not known'),
    ).toBeOnTheScreen();
    expect(screen.getByText('+1 not known')).toBeOnTheScreen();
  });

  it("marks this month's total with an asterisk when a cost is not known", async () => {
    const withUnknown: Visit = {
      ...visit('3', localToday(), 1250),
      expenses: [
        { type: 'Parking', amountCents: 1250 },
        { type: 'Meal', amountCents: null },
      ],
    };
    await renderHome(createMockEmpowerClient({ visits: [withUnknown] }));
    const card = await screen.findByLabelText('Out-of-pocket costs this month');
    expect(card).toHaveTextContent(/\$12\.50\*/);
    expect(card).toHaveTextContent(/Costs you didn't know aren't included in this total/);
    expect(screen.getByLabelText("$12.50, not including costs you didn't know")).toBeOnTheScreen();
  });

  it('shows no asterisk or note when every cost is known', async () => {
    await renderHome(createMockEmpowerClient({ visits }));
    const card = await screen.findByLabelText('Out-of-pocket costs this month');
    expect(card).not.toHaveTextContent(/\*/);
    expect(card).not.toHaveTextContent(/Costs you didn't know/);
    expect(screen.queryByText(/\$12\.50 \+ not known/)).not.toBeOnTheScreen();
  });

  it('opens the Costs tab from View details', async () => {
    await renderHome(createMockEmpowerClient({ visits }));
    await fireEvent.press(await screen.findByRole('link', { name: 'View details of your costs' }));
    expect(router.push).toHaveBeenCalledWith('/costs');
  });

  it("opens an entry's details from Recent Costs", async () => {
    await renderHome(createMockEmpowerClient({ visits }));
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Pharmacy, January 15, 2020, $12.00' }),
    );
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/entry/visit/[id]',
      params: { id: '2' },
    });
  });
});

describe('Home: appointments', () => {
  // Fictional appointment.
  const appointment = (date: string): Appointment => ({
    id: 'appointment-1',
    createdAt: '2026-12-01T12:00:00Z',
    category: 'rehab',
    visitType: 'Physiotherapist',
    place: 'Riverside Physiotherapy',
    date,
  });

  it("reminds about today's appointment and opens the visit form from it", async () => {
    const today = localToday();
    await renderHome(createMockEmpowerClient({ appointments: [appointment(today)] }));
    expect(await screen.findByText('Appointment today')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Log visit' }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/visit/[category]',
      params: expect.objectContaining({ appointment: 'appointment-1', date: today }),
    });
  });

  it('asks "Did you go?" afterwards, and stops once answered', async () => {
    const d = new Date();
    d.setDate(d.getDate() - 3);
    const client = createMockEmpowerClient({ appointments: [appointment(localToday(d))] });
    await renderHome(client);
    expect(await screen.findByText('Did you go to your appointment?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: "It didn't happen" }));
    expect(screen.queryByText('Did you go to your appointment?')).not.toBeOnTheScreen();
    expect(await client.listAppointmentOutcomes()).toMatchObject([{ outcome: 'didNotHappen' }]);
  });

  it('shows the next appointment, and links to the list', async () => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    await renderHome(createMockEmpowerClient({ appointments: [appointment(localToday(d))] }));
    expect(
      await screen.findByRole('button', { name: /^Physiotherapist, Riverside Physiotherapy/ }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Appointment today')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: 'Add or view your appointments' }));
    expect(router.push).toHaveBeenCalledWith('/appointments');
  });
});
