import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { createMockEmpowerClient, EmpowerProvider } from '@/api/empower';
import { MedicationsProvider } from '@/api/medications';
import { VisitsProvider } from '@/api/visits';
import Costs from '@/app/(tabs)/costs';
import type { Visit } from '@/domain/visit';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
}));

// A fictional visit with one expense answered "I don't know".
const visit: Visit = {
  id: 'visit-1',
  category: 'pharmacy',
  visitType: 'Pharmacy',
  date: '2026-11-20',
  expenses: [
    { type: 'Parking', amountCents: 1250 },
    { type: 'Meal', amountCents: null },
  ],
  createdAt: '2026-11-20T12:00:00Z',
};

async function renderCosts(visits: Visit[]) {
  await render(
    <EmpowerProvider client={createMockEmpowerClient({ visits })}>
      <VisitsProvider>
        <MedicationsProvider>
          <Costs />
        </MedicationsProvider>
      </VisitsProvider>
    </EmpowerProvider>,
  );
}

describe('Costs tab total', () => {
  it('marks the total with an asterisk and a note when a cost is not known', async () => {
    await renderCosts([visit]);
    const card = await screen.findByLabelText('All out-of-pocket costs');
    expect(card).toHaveTextContent(/\$12\.50\*/);
    expect(card).toHaveTextContent(/Costs you didn't know aren't included in this total/);
    expect(card).not.toHaveTextContent(/plus 1 cost not known/);
  });

  it('shows no asterisk or note when every cost is known', async () => {
    await renderCosts([{ ...visit, expenses: [{ type: 'Parking', amountCents: 1250 }] }]);
    const card = await screen.findByLabelText('All out-of-pocket costs');
    expect(card).toHaveTextContent(/\$12\.50/);
    expect(card).not.toHaveTextContent(/\*|Costs you didn't know/);
  });
});

describe('Costs tab: adding', () => {
  it('adds a cost from here too, with the same choices as Home', async () => {
    await renderCosts([]);
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a cost' }));
    expect(screen.getByRole('button', { name: 'Medication' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Healthcare visit' }));
    expect(router.push).toHaveBeenCalledWith('/visit');
  });
});
