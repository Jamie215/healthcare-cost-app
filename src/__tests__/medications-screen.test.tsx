import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { MedicationsProvider } from '@/api/medications';
import Medications from '@/app/medications/index';
import type { Medication } from '@/domain/medication';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useIsFocused: () => true,
}));

// A fictional earlier entry.
const ASPIRIN: Medication = {
  id: 'medication-1',
  name: 'Aspirin',
  dose: 325,
  doseUnit: 'mg',
  pillsPerDose: 1,
  dosesPerDay: 2,
  days: 3,
  takenDaily: false,
  costTypes: ['OHIP'],
  source: 'typed',
  createdAt: '2026-12-01T12:00:00.000Z',
};

async function renderScreen(client: EmpowerClient) {
  await render(
    <EmpowerProvider client={client}>
      <MedicationsProvider>
        <Medications />
      </MedicationsProvider>
    </EmpowerProvider>,
  );
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => jest.mocked(router.push).mockClear());

describe('Add medications', () => {
  it('greys out Refill, and says why, until a medication is logged', async () => {
    await renderScreen(createMockEmpowerClient());
    expect(await screen.findByText(/You haven't added any medications yet/)).toBeOnTheScreen();
    await press('Add medication');

    const refill = screen.getByRole('button', { name: 'Refill' });
    expect(refill).toBeDisabled();
    expect(
      screen.getByText('Add a new medication first, then you can refill it'),
    ).toBeOnTheScreen();
    await fireEvent.press(refill);
    expect(router.push).not.toHaveBeenCalled();

    // A new medication can still be added.
    await press('New medication');
    expect(router.push).toHaveBeenCalledWith('/medications/new');
  });

  it('offers Refill once a medication is logged', async () => {
    await renderScreen(createMockEmpowerClient({ medications: [ASPIRIN] }));
    expect(await screen.findByText('Aspirin 325 mg')).toBeOnTheScreen();
    await press('Add medication');

    expect(screen.getByRole('button', { name: 'Refill' })).toBeEnabled();
    expect(screen.getByText("Start from a medication you've logged before")).toBeOnTheScreen();
    await press('Refill');
    expect(router.push).toHaveBeenCalledWith('/medications/refill');
  });
});
