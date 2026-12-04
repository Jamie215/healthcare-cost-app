import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { VisitsProvider } from '@/api/visits';
import { VisitForm } from '@/components/visit-form';
import type { VisitCategory } from '@/data/visit-types';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true, replace: jest.fn() },
  useIsFocused: () => true,
}));

async function renderForm(
  client: EmpowerClient,
  { category = 'pharmacy', visitType }: { category?: VisitCategory; visitType?: string } = {},
) {
  const onSaved = jest.fn();
  await render(
    <EmpowerProvider client={client}>
      <VisitsProvider>
        <VisitForm category={category} visitType={visitType} onSaved={onSaved} />
      </VisitsProvider>
    </EmpowerProvider>,
  );
  return onSaved;
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('VisitForm', () => {
  it('stays on the first page until its questions are answered', async () => {
    const client = createMockEmpowerClient();
    await renderForm(client);
    await press('Next');
    expect(await screen.findByText('Enter a date as YYYY-MM-DD')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save visit' })).not.toBeOnTheScreen();
  });

  it('shows the chosen type of visit, and numbers the questions', async () => {
    await renderForm(createMockEmpowerClient(), { category: 'hospital', visitType: 'Hospital' });
    expect(screen.getByText('Hospital')).toBeOnTheScreen();
    expect(screen.getByText(/^1\. Date of visit/)).toBeOnTheScreen();
    expect(screen.getByText(/^2\. Name of hospital/)).toBeOnTheScreen();
    expect(screen.getByText(/^3\. Who paid for this visit\?/)).toBeOnTheScreen();
  });

  it('numbers follow-up questions with a letter, only after Yes', async () => {
    await renderForm(createMockEmpowerClient(), {
      category: 'primary',
      visitType: 'Family Doctor',
    });
    expect(screen.queryByText(/^3a\. Test\/procedure referred for/)).not.toBeOnTheScreen();
    await fireEvent.press(screen.getAllByText('Yes')[0]!);
    expect(screen.getByText(/^3a\. Test\/procedure referred for/)).toBeOnTheScreen();
    expect(screen.getByText(/^3b\. Date of appointment/)).toBeOnTheScreen();
    expect(screen.getByText(/^4\. Did you take any time off/)).toBeOnTheScreen();
  });

  it('ignores a visit type that does not belong to the category', async () => {
    await renderForm(createMockEmpowerClient(), { category: 'hospital', visitType: 'Pharmacy' });
    expect(screen.getByRole('radio', { name: 'Emergency Care' })).toBeOnTheScreen();
  });

  it('reveals expense rows only after Yes, and saves the visit', async () => {
    const client = createMockEmpowerClient();
    const onSaved = await renderForm(client);

    await fireEvent.changeText(screen.getByLabelText('Date of visit'), '2026-11-03');
    await fireEvent.press(screen.getByText('Out of pocket'));
    await press('Next');

    expect(await screen.findByText(/^3\. Did you incur any other expenses/)).toBeOnTheScreen();
    expect(screen.queryByText('Add expense')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Yes'));
    await press('Add expense');
    await fireEvent.press(screen.getByText('Parking'));
    // A French-language keypad types a comma; it must still save as $12.50.
    await fireEvent.changeText(screen.getByLabelText('Expense 1 cost'), '12,5');
    await press('Save visit');

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [saved] = (await client.listVisits()).visits;
    expect(saved).toMatchObject({
      category: 'pharmacy',
      costCoverage: 'Out of pocket',
      expenses: [{ type: 'Parking', amountCents: 1250 }],
    });
  });

  it('keeps answers when going back to the first page', async () => {
    await renderForm(createMockEmpowerClient());
    await fireEvent.changeText(screen.getByLabelText('Date of visit'), '2026-11-03');
    await fireEvent.press(screen.getByText('Out of pocket'));
    await press('Next');
    await press('Go back');
    expect(await screen.findByDisplayValue('2026-11-03')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Out of pocket' })).toBeChecked();
  });

  it('removes an expense row', async () => {
    await renderForm(createMockEmpowerClient());
    await fireEvent.changeText(screen.getByLabelText('Date of visit'), '2026-11-03');
    await fireEvent.press(screen.getByText('Out of pocket'));
    await press('Next');
    await fireEvent.press(await screen.findByText('Yes'));
    await press('Add expense');
    await press('Remove expense 1');
    expect(screen.queryByLabelText('Expense 1 cost')).not.toBeOnTheScreen();
  });

  it('does not save with an unanswered expenses question', async () => {
    const client = createMockEmpowerClient();
    const onSaved = await renderForm(client);
    await fireEvent.changeText(screen.getByLabelText('Date of visit'), '2026-11-03');
    await fireEvent.press(screen.getByText('Out of pocket'));
    await press('Next');
    await press('Save visit');
    expect(await screen.findByText('Choose Yes or No')).toBeOnTheScreen();
    expect(onSaved).not.toHaveBeenCalled();
    expect((await client.listVisits()).visits).toEqual([]);
  });

  it('asks for at least one expense after Yes', async () => {
    const onSaved = await renderForm(createMockEmpowerClient());
    await fireEvent.changeText(screen.getByLabelText('Date of visit'), '2026-11-03');
    await fireEvent.press(screen.getByText('Out of pocket'));
    await press('Next');
    await fireEvent.press(await screen.findByText('Yes'));
    await press('Save visit');
    expect(await screen.findByText('Add at least one expense')).toBeOnTheScreen();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
