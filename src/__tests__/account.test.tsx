import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { createHttpEmpowerClient } from '@/api/empower/http-client';
import { AppointmentsProvider } from '@/api/appointments';
import { LocationProvider } from '@/api/location';
import { MedicationsProvider } from '@/api/medications';
import { createMockPlacesClient, PlacesProvider } from '@/api/places';
import { QuestionnairesProvider } from '@/api/questionnaires';
import { VisitsProvider } from '@/api/visits';
import Account from '@/app/(tabs)/account';
import Home from '@/app/(tabs)/index';
import type { Questionnaire } from '@/domain/questionnaire';

jest.mock('expo-router', () => ({
  // Links render as text with the link's address, so tests can check where they go.
  Link: ({ children, ...props }: { children: React.ReactNode }) => {
    const { Text } = jest.requireActual('react-native');
    return <Text {...props}>{children}</Text>;
  },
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
        <LocationProvider>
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
        </LocationProvider>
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

  it('puts both demo controls in one card', async () => {
    await renderTabs(createMockEmpowerClient());
    expect(await screen.findAllByText('Demo for reviewers')).toHaveLength(1);
    // Each card has a title: the participant's name, and Demo for reviewers.
    expect(screen.getByRole('header', { name: 'Alex' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Demo for reviewers' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Skip ahead' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: "Pretend I'm at a health place" })).toBeOnTheScreen();
    expect(screen.queryByText(/\(optional\)/)).not.toBeOnTheScreen();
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

  it('leaves out Skip ahead with the real EmPOWER', async () => {
    const client = createHttpEmpowerClient('https://example.org');
    jest.spyOn(client, 'getSession').mockResolvedValue(null);
    jest.spyOn(client, 'listVisits').mockResolvedValue({ visits: [], unreadable: 0 });
    jest.spyOn(client, 'listMedications').mockResolvedValue({ medications: [], unreadable: 0 });
    jest.spyOn(client, 'listQuestionnaires').mockResolvedValue([]);
    await renderTabs(client);
    expect(await screen.findByText('Not signed in')).toBeOnTheScreen();
    // Skip ahead needs the mock EmPOWER; the places client here is still the mock.
    expect(screen.queryByRole('button', { name: 'Skip ahead 90 days' })).not.toBeOnTheScreen();
    expect(screen.getByText('Demo for reviewers')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Off' })).toBeOnTheScreen();
  });
});

describe('Account: location check', () => {
  // A fictional spot, with the browser's answer to "may this app use location?".
  const setLocation = (allowed: PermissionState) => {
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: jest.fn((ok: PositionCallback) =>
          ok({ coords: { latitude: 45, longitude: -80, accuracy: 12 } } as GeolocationPosition),
        ),
      },
    });
    Object.defineProperty(globalThis.navigator, 'permissions', {
      configurable: true,
      value: { query: async () => ({ state: allowed }) },
    });
  };
  beforeEach(() => {
    const saved = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => saved.get(k) ?? null,
        setItem: (k: string, v: string) => saved.set(k, v),
      },
    });
  });
  afterEach(() => {
    delete (globalThis.navigator as { geolocation?: unknown }).geolocation;
    delete (globalThis.navigator as { permissions?: unknown }).permissions;
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('is not shown where the phone has no location feature', async () => {
    await renderTabs(createMockEmpowerClient());
    await screen.findByText('Demo for reviewers');
    expect(screen.queryByText('Location check')).not.toBeOnTheScreen();
  });

  it('explains the check, and turns it on and off', async () => {
    setLocation('prompt');
    await renderTabs(createMockEmpowerClient());
    expect(await screen.findByText('Location check')).toBeOnTheScreen();
    expect(screen.getByText(/your location is sent to the study's server/)).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: '© OpenStreetMap' })).toHaveProp(
      'href',
      'https://www.openstreetmap.org/copyright',
    );
    const box = screen.getByRole('checkbox', { name: 'Check where I am when I open the app' });
    expect(box).not.toBeChecked();

    await fireEvent.press(box);
    expect(navigator.geolocation.getCurrentPosition).toHaveBeenCalled();
    await waitFor(() => expect(box).toBeChecked());
    // Home no longer asks, now it's on.
    expect(screen.queryByText("Notice when you're at a health place?")).not.toBeOnTheScreen();

    await fireEvent.press(box);
    await waitFor(() => expect(box).not.toBeChecked());
    expect(globalThis.localStorage.getItem('healthcare-cost-app:location-check')).toBe('off');
  });

  it('says when the browser blocks location', async () => {
    setLocation('denied');
    await renderTabs(createMockEmpowerClient());
    expect(await screen.findByText(/Your browser blocks location for this app/)).toBeOnTheScreen();
  });
});
