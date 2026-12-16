import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { VisitsProvider } from '@/api/visits';
import { VisitForm } from '@/components/visit-form';
import type { VisitCategory } from '@/data/visit-types';
import { localToday, type Visit, type VisitPrefill } from '@/domain/visit';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true, replace: jest.fn() },
  useIsFocused: () => true,
}));

async function renderForm(
  client: EmpowerClient,
  {
    category = 'pharmacy',
    visitType,
    prefill,
  }: { category?: VisitCategory; visitType?: string; prefill?: VisitPrefill } = {},
) {
  const onSaved = jest.fn();
  await render(
    <EmpowerProvider client={client}>
      <VisitsProvider>
        <VisitForm category={category} visitType={visitType} prefill={prefill} onSaved={onSaved} />
      </VisitsProvider>
    </EmpowerProvider>,
  );
  return onSaved;
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

/** Answers a pharmacy visit's first page (date, no tests) and turns to the second. */
async function answerFirstPage() {
  await fireEvent.changeText(screen.getByLabelText('Date of visit'), '11/03/2026');
  await fireEvent.press(screen.getByText('No'));
  await press('Next');
}

/** Opens a dropdown and picks one of its options. */
async function choose(dropdown: string, option: string) {
  await press(dropdown);
  await fireEvent.press(screen.getByRole('radio', { name: option }));
}

/** On the second page: Yes or No for the expenses question (0) or the assistance one (1). */
const answer = async (label: 'Yes' | 'No', question: 0 | 1) =>
  fireEvent.press((await screen.findAllByText(label))[question]!);

describe('VisitForm', () => {
  it('stays on the first page until its questions are answered', async () => {
    const client = createMockEmpowerClient();
    await renderForm(client);
    await press('Next');
    expect(await screen.findByText('Enter a date as MM/DD/YYYY')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save visit' })).not.toBeOnTheScreen();
  });

  it('shows the chosen type of visit, and numbers the questions', async () => {
    await renderForm(createMockEmpowerClient(), { category: 'hospital', visitType: 'Hospital' });
    expect(screen.getByText('Hospital')).toBeOnTheScreen();
    expect(screen.getByText(/^1\. Date of visit/)).toBeOnTheScreen();
    expect(screen.getByText(/^2\. Name of hospital/)).toBeOnTheScreen();
    expect(screen.getByText(/^3\. Reason for visit/)).toBeOnTheScreen();
    expect(screen.getByText(/^4\. Were you admitted overnight\?/)).toBeOnTheScreen();
    expect(screen.getByText(/^5\. Did you have any tests\/imaging done\?/)).toBeOnTheScreen();
    expect(screen.getByText(/^6\. Did you take any time off/)).toBeOnTheScreen();
    expect(screen.queryByText(/Who paid|Type of cost/)).not.toBeOnTheScreen();
  });

  it('asks the questions of each visit type, as in the prototype', async () => {
    await renderForm(createMockEmpowerClient(), {
      category: 'specialist',
      visitType: 'Orthopaedic Surgeon',
    });
    expect(screen.getByText(/^2\. Reason for visit/)).toBeOnTheScreen();
    expect(
      screen.getByRole('checkbox', { name: 'Visit was related to knee replacement' }),
    ).not.toBeChecked();
    expect(screen.getByText(/^3\. Location/)).toBeOnTheScreen();
    expect(screen.getByText(/^4\. Were you referred/)).toBeOnTheScreen();
  });

  it('shows the hospital stay questions after Yes', async () => {
    await renderForm(createMockEmpowerClient(), { category: 'hospital', visitType: 'Hospital' });
    await fireEvent.press(screen.getAllByText('Yes')[0]!);
    expect(screen.getByText(/^4a\. Admission date/)).toBeOnTheScreen();
    expect(screen.getByText(/^4b\. Discharge date/)).toBeOnTheScreen();
    expect(
      screen.getByText(/^4c\. Major surgery\/procedure if any \(optional\)/),
    ).toBeOnTheScreen();
    expect(screen.getByText(/^4d\. Discharge to/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Discharge to'), 'mount sinai');
    expect(screen.getByRole('button', { name: /Mount Sinai Hospital/ })).toBeOnTheScreen();
  });

  it('asks for the hospital name before turning the page', async () => {
    await renderForm(createMockEmpowerClient(), { category: 'hospital', visitType: 'Hospital' });
    await press('Next');
    expect(await screen.findByText('Enter the name of the hospital')).toBeOnTheScreen();
  });

  it('starts from an appointment or place: its date and the hospital name', async () => {
    const today = localToday();
    await renderForm(createMockEmpowerClient(), {
      category: 'hospital',
      visitType: 'Emergency Care',
      prefill: { date: today, place: 'Lakeview Hospital' },
    });
    const [y, m, d] = today.split('-');
    expect(screen.getByLabelText('Date of visit')).toHaveDisplayValue(`${m}/${d}/${y}`);
    expect(screen.getByLabelText('Name of hospital')).toHaveDisplayValue('Lakeview Hospital');
  });

  it('passes the saved visit on, so an appointment can be marked as logged', async () => {
    const onSaved = await renderForm(createMockEmpowerClient());
    await answerFirstPage();
    await answer('No', 0);
    await answer('No', 1);
    await press('Save visit');
    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: expect.any(String) })),
    );
  });

  it('suggests hospitals from earlier visits first', async () => {
    // A fictional earlier visit.
    const earlier: Visit = {
      id: 'visit-1',
      category: 'hospital',
      visitType: 'Hospital',
      date: '2026-10-01',
      hospitalName: 'Toronto Western Hospital',
      expenses: [],
      createdAt: '2026-10-01T12:00:00.000Z',
    };
    await renderForm(createMockEmpowerClient({ visits: [earlier] }), {
      category: 'hospital',
      visitType: 'Hospital',
    });
    await fireEvent(screen.getByLabelText('Name of hospital'), 'focus');
    expect(
      await screen.findByRole('button', {
        name: /Toronto Western Hospital.*You entered this before/,
      }),
    ).toBeOnTheScreen();
  });

  it('asks what was paid for a clinic visit only after Out of pocket', async () => {
    const client = createMockEmpowerClient();
    const onSaved = await renderForm(client, {
      category: 'clinic',
      visitType: 'Sleep Disorder Clinic',
    });
    await fireEvent.changeText(screen.getByLabelText('Date of visit'), '11/03/2026');
    expect(screen.queryByLabelText('How much did you pay for this visit?')).not.toBeOnTheScreen();
    await choose('Type of cost', 'OHIP');
    expect(screen.queryByLabelText('How much did you pay for this visit?')).not.toBeOnTheScreen();
    await choose('Type of cost', 'Out of pocket');
    expect(screen.getByText(/^2a\. How much did you pay for this visit\?/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('How much did you pay for this visit?'), '75');
    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'Visit was related to knee replacement' }),
    );
    await fireEvent.press(screen.getByText('No'));
    await press('Next');
    expect(await screen.findByText(/^4\. Did you incur any other expenses/)).toBeOnTheScreen();
    await answer('No', 0);
    await answer('Yes', 1);
    expect(screen.getByText(/^5a\. Number of hours of assistance/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Number of hours of assistance'), '2');
    await fireEvent.changeText(screen.getByLabelText('Number of hours off paid employment'), '1.5');
    await press('Save visit');

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [saved] = (await client.listVisits()).visits;
    expect(saved).toMatchObject({
      visitCostCents: 7500,
      costCoverage: 'Out of pocket',
      kneeRelated: true,
      assistance: { hours: 2, workHours: 1.5 },
    });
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

  it('formats a typed date, and picks one from the calendar', async () => {
    await renderForm(createMockEmpowerClient());
    const date = screen.getByLabelText('Date of visit');
    // A number keypad has no "/" key, so the slashes are added while typing.
    await fireEvent.changeText(date, '1103');
    expect(date).toHaveDisplayValue('11/03');
    await fireEvent.changeText(date, '11032026');
    expect(date).toHaveDisplayValue('11/03/2026');

    await press('Choose date of visit');
    expect(screen.getByText('November 2026')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tuesday, November 3, 2026' })).toBeSelected();
    await press('Thursday, November 5, 2026');
    expect(date).toHaveDisplayValue('11/05/2026');
  });

  it('does not offer future days for the visit date', async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 20, 12), doNotFake: ['setTimeout'] });
    try {
      await renderForm(createMockEmpowerClient());
      await press('Choose date of visit');
      expect(screen.getByRole('button', { name: 'Friday, November 20, 2026' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Saturday, November 21, 2026' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
      await press('Choose today');
      expect(screen.getByLabelText('Date of visit')).toHaveDisplayValue('11/20/2026');
    } finally {
      jest.useRealTimers();
    }
  });

  it('ignores a visit type that does not belong to the category', async () => {
    await renderForm(createMockEmpowerClient(), { category: 'hospital', visitType: 'Pharmacy' });
    expect(screen.getByRole('radio', { name: 'Emergency Care' })).toBeOnTheScreen();
  });

  it('reveals expense rows only after Yes, and saves the visit', async () => {
    const client = createMockEmpowerClient();
    const onSaved = await renderForm(client);

    await answerFirstPage();

    expect(await screen.findByText(/^3\. Did you incur any other expenses/)).toBeOnTheScreen();
    expect(screen.getByText(/^4\. Did you receive assistance/)).toBeOnTheScreen();
    expect(screen.queryByText('Add expense')).not.toBeOnTheScreen();
    await answer('Yes', 0);
    expect(screen.getByText(/^3a\. Please specify, with approximate costs:/)).toBeOnTheScreen();
    await answer('No', 1);
    await press('Add expense');
    await choose('Expense 1 type', 'Parking');
    // A French-language keypad types a comma; it must still save as $12.50.
    await fireEvent.changeText(screen.getByLabelText('Expense 1 cost'), '12,5');
    await press('Save visit');

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [saved] = (await client.listVisits()).visits;
    expect(saved).toMatchObject({
      category: 'pharmacy',
      expenses: [{ type: 'Parking', amountCents: 1250 }],
    });
  });

  it('saves an expense answered "I don\'t know" without an amount', async () => {
    const client = createMockEmpowerClient();
    const onSaved = await renderForm(client);
    await answerFirstPage();
    await answer('Yes', 0);
    await answer('No', 1);
    await press('Add expense');
    await choose('Expense 1 type', 'Parking');
    await fireEvent.press(
      screen.getByRole('checkbox', { name: "Expense 1: I don't know the cost" }),
    );
    // The cost box gives way to "Not known".
    expect(screen.queryByLabelText('Expense 1 cost')).not.toBeOnTheScreen();
    expect(screen.getByText('Not known')).toBeOnTheScreen();
    await press('Save visit');

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [saved] = (await client.listVisits()).visits;
    expect(saved?.expenses).toEqual([{ type: 'Parking', amountCents: null }]);
  });

  it('keeps answers when going back to the first page', async () => {
    await renderForm(createMockEmpowerClient());
    await answerFirstPage();
    await press('Go back');
    expect(await screen.findByDisplayValue('11/03/2026')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'No' })).toBeChecked();
  });

  it('removes an expense row', async () => {
    await renderForm(createMockEmpowerClient());
    await answerFirstPage();
    await answer('Yes', 0);
    await press('Add expense');
    await press('Remove expense 1');
    expect(screen.queryByLabelText('Expense 1 cost')).not.toBeOnTheScreen();
  });

  it('does not save with an unanswered expenses question', async () => {
    const client = createMockEmpowerClient();
    const onSaved = await renderForm(client);
    await answerFirstPage();
    await press('Save visit');
    // Both the expenses and the assistance questions are unanswered.
    expect(await screen.findAllByText('Choose Yes or No')).toHaveLength(2);
    expect(onSaved).not.toHaveBeenCalled();
    expect((await client.listVisits()).visits).toEqual([]);
  });

  it('asks for at least one expense after Yes', async () => {
    const onSaved = await renderForm(createMockEmpowerClient());
    await answerFirstPage();
    await answer('Yes', 0);
    await answer('No', 1);
    await press('Save visit');
    expect(await screen.findByText('Add at least one expense')).toBeOnTheScreen();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
