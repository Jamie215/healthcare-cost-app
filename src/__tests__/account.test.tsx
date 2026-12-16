import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { createHttpEmpowerClient } from '@/api/empower/http-client';
import { AppointmentsProvider } from '@/api/appointments';
import { MedicationsProvider } from '@/api/medications';
import { createMockPlacesClient, PlacesProvider } from '@/api/places';
import { QuestionnairesProvider } from '@/api/questionnaires';
import { VisitsProvider } from '@/api/visits';
import Account from '@/app/(tabs)/account';
import Home from '@/app/(tabs)/index';
import type { Questionnaire } from '@/domain/questionnaire';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useIsFocused: () => true,
}));

// A fictional intake sent today; only the date matters here.
const intakeToday = {
  id: 'intake-1',
  kind: 'intake',
  submittedAt: new Date().toISOString(),
  answers: {},
} as unknown as Questionnaire;

// Home and Account side by side, sharing the app's providers, as the tabs do.
async function renderTabs(client: EmpowerClient) {
  await render(
    <EmpowerProvider client={client}>
      <PlacesProvider client={createMockPlacesClient}>
        <VisitsProvider>
          <MedicationsProvider>
            <QuestionnairesProvider>
              <AppointmentsProvider>
                <Home />
                <Account />
              </AppointmentsProvider>
            </QuestionnairesProvider>
          </MedicationsProvider>
        </VisitsProvider>
      </PlacesProvider>
    </EmpowerProvider>,
  );
}

describe('Account demo controls', () => {
  it('skips ahead so Home asks for the check-in', async () => {
    await renderTabs(createMockEmpowerClient({ questionnaires: [intakeToday] }));
    expect(screen.queryByText('3-Month Check-in')).not.toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole('button', { name: 'Skip ahead 90 days' }));
    expect(await screen.findByText('3-Month Check-in')).toBeOnTheScreen();
    expect(screen.getByText('Done. The 3-Month Check-in is now on Home.')).toBeOnTheScreen();
  });

  it('asks for the intake first', async () => {
    await renderTabs(createMockEmpowerClient());
    expect(await screen.findByText('Finish the intake questions first.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Skip ahead 90 days' })).toBeDisabled();
  });

  it('pretends to be at a fictional health place, so Home asks about a visit there', async () => {
    await renderTabs(createMockEmpowerClient());
    expect(screen.queryByText('Possible healthcare visit')).not.toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole('radio', { name: 'Riverside Physiotherapy' }));
    expect(await screen.findByText(/You seem to be at Riverside Physiotherapy/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Off' }));
    await waitFor(() =>
      expect(screen.queryByText('Possible healthcare visit')).not.toBeOnTheScreen(),
    );
  });

  it('is not shown with the real EmPOWER', async () => {
    const client = createHttpEmpowerClient('https://example.org');
    jest.spyOn(client, 'getSession').mockResolvedValue(null);
    jest.spyOn(client, 'listVisits').mockResolvedValue({ visits: [], unreadable: 0 });
    jest.spyOn(client, 'listMedications').mockResolvedValue({ medications: [], unreadable: 0 });
    jest.spyOn(client, 'listQuestionnaires').mockResolvedValue([]);
    await renderTabs(client);
    expect(await screen.findByText('Not signed in')).toBeOnTheScreen();
    expect(screen.queryByText('Demo for reviewers')).not.toBeOnTheScreen();
  });
});
