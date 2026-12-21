import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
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
    const card = await screen.findByLabelText('Your out-of-pocket costs');
    expect(card).toHaveTextContent(/\$12\.50\*/);
    expect(card).toHaveTextContent(/Costs you didn't know aren't included in this total/);
    expect(card).not.toHaveTextContent(/plus 1 cost not known/);
  });

  it('shows no asterisk or note when every cost is known', async () => {
    await renderCosts([{ ...visit, expenses: [{ type: 'Parking', amountCents: 1250 }] }]);
    const card = await screen.findByLabelText('Your out-of-pocket costs');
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

describe('Costs tab: the list', () => {
  it('lists each cost with a readable date, and a cost not known under the amount', async () => {
    await renderCosts([visit]);
    expect(
      await screen.findByLabelText('Pharmacy, November 20, 2026, $12.50, plus 1 cost not known'),
    ).toBeOnTheScreen();
    expect(screen.getByText('+1 not known')).toBeOnTheScreen();
  });

  it("opens an entry's details", async () => {
    await renderCosts([visit]);
    await fireEvent.press(
      await screen.findByRole('button', { name: /^Pharmacy, November 20, 2026/ }),
    );
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/entry/visit/[id]',
      params: { id: 'visit-1' },
    });
  });
});

describe('Costs tab: layout', () => {
  it('shows only a message, no totals, when there are no costs yet', async () => {
    await renderCosts([]);
    expect(await screen.findByText(/You haven't added any costs yet/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Your out-of-pocket costs')).not.toBeOnTheScreen();
    expect(screen.queryByText('$0.00')).not.toBeOnTheScreen();
  });

  it('groups costs under month headings with their totals', async () => {
    await renderCosts([
      visit,
      {
        ...visit,
        id: 'visit-2',
        date: '2026-10-05',
        expenses: [{ type: 'Parking', amountCents: 300 }],
      },
    ]);
    expect(
      await screen.findByRole('header', { name: /^November 2026, \$12\.50, not including/ }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'October 2026, $3.00' })).toBeOnTheScreen();
  });

  it('keeps the OHIP note inside the totals card', async () => {
    await renderCosts([visit]);
    const card = await screen.findByLabelText('Your out-of-pocket costs');
    expect(card).toHaveTextContent(/Costs covered by OHIP or insurance aren't included/);
    expect(card).toHaveTextContent(/All recorded/);
  });
});

describe('Costs tab: loading', () => {
  it('shows the error with Try again, and loads the costs after it is pressed', async () => {
    const mock = createMockEmpowerClient({ visits: [visit] });
    const listMedications = jest
      .fn<ReturnType<EmpowerClient['listMedications']>, []>()
      .mockRejectedValueOnce(new Error('Could not reach EmPOWER'))
      .mockImplementation(() => mock.listMedications());
    await render(
      <EmpowerProvider client={{ ...mock, listMedications }}>
        <VisitsProvider>
          <MedicationsProvider>
            <Costs />
          </MedicationsProvider>
        </VisitsProvider>
      </EmpowerProvider>,
    );
    await screen.findByText('Could not reach EmPOWER');
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('Your out-of-pocket costs')).toBeOnTheScreen();
    expect(screen.queryByText('Could not reach EmPOWER')).not.toBeOnTheScreen();
  });
});
