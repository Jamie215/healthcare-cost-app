import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { MedicationsProvider } from '@/api/medications';
import { VisitsProvider } from '@/api/visits';
import Home from '@/app/(tabs)/index';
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
          <Home />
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

  it('opens the Add a cost menu, then the visit types or medications', async () => {
    await renderHome(createMockEmpowerClient());
    const add = await screen.findByRole('button', { name: 'Add a cost' });
    expect(add).toBeCollapsed();
    await fireEvent.press(add);
    expect(add).toBeExpanded();
    await fireEvent.press(screen.getByRole('button', { name: 'Healthcare visit' }));
    expect(router.push).toHaveBeenCalledWith('/visit');
    await fireEvent.press(add);
    await fireEvent.press(screen.getByRole('button', { name: 'Medication' }));
    expect(router.push).toHaveBeenCalledWith('/medications');
    expect(screen.queryByRole('button', { name: 'Healthcare visit' })).not.toBeOnTheScreen();
  });

  it('shows the questionnaire reminders, switched off until they are built', async () => {
    await renderHome(createMockEmpowerClient());
    expect(await screen.findByRole('button', { name: 'Start questionnaire' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Start check-in' })).toBeDisabled();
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

  it('adds up only this month in Costs this Month', async () => {
    await renderHome(createMockEmpowerClient({ visits }));
    const card = await screen.findByLabelText('Costs this month');
    expect(card).toHaveTextContent(/\$18\.50/);
    expect(card).not.toHaveTextContent(/\$30\.50/);
  });

  it('lists recent costs with a readable date', async () => {
    await renderHome(createMockEmpowerClient({ visits }));
    expect(await screen.findByLabelText('Pharmacy, January 15, 2020, $12.00')).toBeOnTheScreen();
  });

  it('opens the Costs tab from View details', async () => {
    await renderHome(createMockEmpowerClient({ visits }));
    await fireEvent.press(await screen.findByRole('link', { name: 'View details of your costs' }));
    expect(router.push).toHaveBeenCalledWith('/costs');
  });
});
