import { render, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { MedicationsProvider } from '@/api/medications';
import { VisitsProvider } from '@/api/visits';
import MedicationEntry from '@/app/entry/medication/[id]';
import VisitEntry from '@/app/entry/visit/[id]';
import type { Medication } from '@/domain/medication';
import type { Visit } from '@/domain/visit';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: jest.fn(),
}));

// Fictional entries.
const visit: Visit = {
  id: 'visit-1',
  category: 'clinic',
  visitType: 'Pain Management Clinic',
  date: '2026-11-20',
  costCoverage: 'Out of pocket',
  visitCostCents: 4000,
  expenses: [
    { type: 'Parking', amountCents: 1250 },
    { type: 'Meal', amountCents: null },
  ],
  createdAt: '2026-11-20T12:00:00Z',
};
const medication: Medication = {
  id: 'med-1',
  name: 'Aspirin',
  dose: 325,
  doseUnit: 'mg',
  pillsPerDose: 1,
  dosesPerDay: 1,
  takenDaily: true,
  costTypes: ['OHIP'],
  source: 'label',
  createdAt: '2026-11-20T12:00:00Z',
};

async function renderEntry(screenToShow: React.ReactElement, id: string, client?: EmpowerClient) {
  jest.mocked(useLocalSearchParams).mockReturnValue({ id });
  await render(
    <EmpowerProvider
      client={client ?? createMockEmpowerClient({ visits: [visit], medications: [medication] })}
    >
      <VisitsProvider>
        <MedicationsProvider>{screenToShow}</MedicationsProvider>
      </VisitsProvider>
    </EmpowerProvider>,
  );
}

describe('visit details screen', () => {
  it('shows what the participant paid and every answer', async () => {
    await renderEntry(<VisitEntry />, 'visit-1');
    // $40.00 visit + $12.50 parking; the meal was answered "I don't know".
    const paid = await screen.findByLabelText('What you paid');
    expect(paid).toHaveTextContent(/^November 20, 2026/);
    expect(paid).toHaveTextContent(/\$52\.50/);
    expect(paid).toHaveTextContent(/plus 1 cost not known: Meal/);
    expect(paid).not.toHaveTextContent(/\+ not known/);
    expect(screen.getByRole('header', { name: 'Pain Management Clinic' })).toBeOnTheScreen();
    // Said once, at the top; not repeated as answers.
    expect(screen.queryByLabelText(/^Date of visit,/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Type of visit,/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('How much did you pay for this visit?, $40.00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Meal, Not known')).toBeOnTheScreen();
  });

  it('says so when no saved visit has the id', async () => {
    await renderEntry(<VisitEntry />, 'visit-missing');
    expect(await screen.findByText(/This entry couldn't be found/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Go back' })).toBeOnTheScreen(); // the header's arrow
  });

  it('shows the error when visits could not be loaded', async () => {
    const client: EmpowerClient = {
      ...createMockEmpowerClient(),
      listVisits: () => Promise.reject(new Error('Could not reach EmPOWER')),
    };
    await renderEntry(<VisitEntry />, 'visit-1', client);
    expect(await screen.findByText('Could not reach EmPOWER')).toBeOnTheScreen();
    expect(screen.queryByText(/couldn't be found/)).not.toBeOnTheScreen();
  });
});

describe('medication details screen', () => {
  it('shows the answers, and $0.00 paid when covered by OHIP', async () => {
    await renderEntry(<MedicationEntry />, 'med-1');
    const paid = await screen.findByLabelText('What you paid');
    expect(paid).toHaveTextContent(/\$0\.00/);
    // No start date: it counts on the day it was entered.
    expect(paid).toHaveTextContent(/^Medication · entered November 20, 2026/);
    expect(screen.getByRole('header', { name: 'Aspirin 325 mg' })).toBeOnTheScreen();
    expect(screen.getByLabelText('How long, Taken daily')).toBeOnTheScreen();
    expect(screen.getByLabelText('Entered, From a photo of the label')).toBeOnTheScreen();
  });

  it('does not show a visit with the same id as a medication', async () => {
    await renderEntry(<MedicationEntry />, 'visit-1');
    expect(await screen.findByText(/This entry couldn't be found/)).toBeOnTheScreen();
  });
});
