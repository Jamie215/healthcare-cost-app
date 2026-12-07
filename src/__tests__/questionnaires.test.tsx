import { router } from 'expo-router';
import { Text } from 'react-native';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { MedicationsProvider } from '@/api/medications';
import { QuestionnairesProvider } from '@/api/questionnaires';
import CheckinLayout from '@/app/checkin/_layout';
import CheckinAssistance from '@/app/checkin/assistance';
import CheckinCaregiving from '@/app/checkin/caregiving';
import CheckinComplete from '@/app/checkin/complete';
import CheckinEmployment from '@/app/checkin/index';
import CheckinHomemaking from '@/app/checkin/homemaking';
import CheckinLiving from '@/app/checkin/living';
import IntakeLayout from '@/app/intake/_layout';
import IntakeComplete from '@/app/intake/complete';
import IntakeEmployment from '@/app/intake/index';
import IntakeMedications from '@/app/intake/medications';

function Home() {
  return <Text>Home screen</Text>;
}
function NewMedication() {
  return <Text>Add a new medication</Text>;
}

async function renderFlow(client: EmpowerClient, initialUrl: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EmpowerProvider client={client}>
      <MedicationsProvider>
        <QuestionnairesProvider>{children}</QuestionnairesProvider>
      </MedicationsProvider>
    </EmpowerProvider>
  );
  return renderRouter(
    {
      index: Home,
      'medications/new': NewMedication,
      'intake/_layout': IntakeLayout,
      'intake/index': IntakeEmployment,
      'intake/medications': IntakeMedications,
      'intake/complete': IntakeComplete,
      'checkin/_layout': CheckinLayout,
      'checkin/index': CheckinEmployment,
      'checkin/homemaking': CheckinHomemaking,
      'checkin/caregiving': CheckinCaregiving,
      'checkin/assistance': CheckinAssistance,
      'checkin/living': CheckinLiving,
      'checkin/complete': CheckinComplete,
    },
    { initialUrl, wrapper },
  );
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
/** Answers a question shown as options (Yes/No, or a list of radios). */
const answer = (question: string, option: string) =>
  fireEvent.press(
    within(screen.getByLabelText(question)).getByRole('radio', {
      name: option,
    }),
  );
/** Picks an option from a dropdown. */
async function select(question: string, option: string) {
  await press(question);
  await fireEvent.press(screen.getByRole('radio', { name: option }));
}
const tick = (label: string) => fireEvent.press(screen.getByRole('checkbox', { name: label }));

const EMPLOYED = 'Are you currently actively employed?';
const INTAKE_STATUS =
  'Which of the following best describes your employment status or main activity at the time of enrollment? Select one only.';
const OCCUPATION = 'If employed, what was your occupation (e.g. plumber, lawyer, teacher, etc)?';
const INCOME = 'What best describes your annual household income?';

describe('Intake questionnaire', () => {
  it('asks every visible question before moving on', async () => {
    const r = await renderFlow(createMockEmpowerClient(), '/intake');
    expect(screen.getByText('Step 1 out of 2')).toBeOnTheScreen();
    await press('Next');
    expect(await screen.findByText('Choose Yes or No')).toBeOnTheScreen();
    expect(screen.getByText('Select your household income')).toBeOnTheScreen();
    expect(r.getPathname()).toBe('/intake');
    // Follow-ups appear only after the answer that opens them.
    expect(screen.queryByLabelText(OCCUPATION)).not.toBeOnTheScreen();
    await answer(EMPLOYED, 'Yes');
    expect(screen.getByLabelText(OCCUPATION)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Are you retired?')).not.toBeOnTheScreen();
  });

  it('keeps answers when going back, and sends them on Finish', async () => {
    const client = createMockEmpowerClient();
    const r = await renderFlow(client, '/intake');
    await answer(EMPLOYED, 'Yes');
    await select(INTAKE_STATUS, 'Employed part-time');
    await type(OCCUPATION, 'Teacher');
    await select(INCOME, 'Prefer not to answer');
    await press('Next');
    await waitFor(() => expect(r.getPathname()).toBe('/intake/medications'));
    expect(screen.getByText('Step 2 out of 2')).toBeOnTheScreen();
    expect(screen.getByText(/No medications added/)).toBeOnTheScreen();

    await press('Go back');
    await waitFor(() => expect(r.getPathname()).toBe('/intake'));
    expect(screen.getByLabelText(OCCUPATION)).toHaveDisplayValue('Teacher');

    await press('Next');
    await waitFor(() => expect(r.getPathname()).toBe('/intake/medications'));
    await press('Finish');
    await waitFor(() => expect(r.getPathname()).toBe('/intake/complete'));
    expect(screen.getByText('Intake questions completed')).toBeOnTheScreen();
    expect(await client.listQuestionnaires()).toMatchObject([
      {
        kind: 'intake',
        answers: {
          employed: true,
          status: 'Employed part-time',
          occupation: 'Teacher',
          income: 'Prefer not to answer',
        },
      },
    ]);
  });

  it('opens "Add a new medication" directly, with no Refill to choose', async () => {
    const r = await renderFlow(createMockEmpowerClient(), '/intake/medications');
    await press('Add medication');
    expect(screen.queryByRole('button', { name: 'Refill' })).not.toBeOnTheScreen();
    await waitFor(() => expect(r.getPathname()).toBe('/medications/new'));
    expect(r.getSearchParams()).toEqual({ from: 'intake' });
  });

  it('asks before leaving with the close button', async () => {
    const r = await renderFlow(createMockEmpowerClient(), '/intake');
    await press('Close');
    expect(screen.getByText('Exit questionnaire?')).toBeOnTheScreen();
    await press('No, continue');
    expect(r.getPathname()).toBe('/intake');
    await press('Close');
    await press('Yes, exit');
    await waitFor(() => expect(r.getPathname()).toBe('/'));
  });
});

const TIME_OFF_WORK =
  'Over the past 3 months, how much time off paid employment did you take off as a result of your health?';
const HOMEMAKING =
  'Over the past 3 months, how much time off homemaking activities did you take off as a result of your health?';
const VOLUNTEERING =
  'Over the past 3 months, how much time off volunteer activities did you take off as a result of your health?';
const ROLE = 'Over the past 3 months,';
const ASSISTED =
  'Over the past 3 months, have you received assistance from a relative or a friend for health care, personal care, shopping, household activities, or transportation because of your health? (Check all that apply)';
const LIVING = 'Over the past 3 months, has there been a change to your living status?';

describe('3-month check-in', () => {
  it('checks time off: days and hours, or None', async () => {
    await renderFlow(createMockEmpowerClient(), '/checkin');
    expect(screen.getByText('Step 1 out of 5')).toBeOnTheScreen();
    // The first step has no step before it.
    expect(screen.queryByRole('button', { name: 'Go back' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Return Home' })).toBeOnTheScreen();
    await type(`${TIME_OFF_WORK}: days`, '1.5');
    await press('Next');
    expect(await screen.findByText('Enter a whole number of days')).toBeOnTheScreen();
    await tick(`${TIME_OFF_WORK}: none`);
    expect(screen.getByLabelText(`${TIME_OFF_WORK}: days`)).toHaveDisplayValue('');
    expect(screen.queryByText('Enter a whole number of days')).not.toBeOnTheScreen();
  });

  it('walks all five steps and sends only the questions that were shown', async () => {
    const client = createMockEmpowerClient();
    const r = await renderFlow(client, '/checkin');
    const next = async (path: string) => {
      await press('Next');
      await waitFor(() => expect(r.getPathname()).toBe(path));
    };

    // 1. Employment
    await answer(
      'Has there been any change to your employment status over the last 3 months?',
      'No',
    );
    await type(`${TIME_OFF_WORK}: days`, '2');
    await type(`${TIME_OFF_WORK}: hours`, '3.5');
    await select(INCOME, '$40,000-$59,999');
    await next('/checkin/homemaking');

    // 2. Homemaking
    expect(screen.getByText('Step 2 out of 5')).toBeOnTheScreen();
    await tick(`${HOMEMAKING}: none`);
    await press('Next');
    expect(await screen.findByText('Enter the days, or tick "None"')).toBeOnTheScreen();
    await type(`${VOLUNTEERING}: days`, '0');
    await type(`${VOLUNTEERING}: hours`, '4');
    expect(screen.getByLabelText(`${HOMEMAKING}: days`)).toBeDisabled();
    await next('/checkin/caregiving');

    // 3. Caregiving
    await answer(ROLE, 'I was NOT a primary caregiver and now I AM a primary caregiver');
    await type('Date of change', '10/01/2026');
    await type('Reason for becoming a primary caregiver', 'A relative moved in');
    await tick('How many days of primary caregiving did you provide?: none');
    await next('/checkin/assistance');

    // 4. Assistance
    await answer(ASSISTED, 'Yes');
    await press('Next');
    expect(await screen.findByText('Select at least one activity')).toBeOnTheScreen();
    await tick('Housework');
    expect(screen.queryByText('Select at least one activity')).not.toBeOnTheScreen();
    await type('Housework: number of hours of assistance', '6');
    await type('Housework: number of hours off paid employment', '0');
    await tick('Assistance was needed because of knee replacement');
    await next('/checkin/living');

    // 5. Living
    await answer(LIVING, 'Yes');
    await answer('Is the change in living status related to your knee replacement?', 'Yes');
    await answer(
      'Which option best describes the change in your living status?',
      'Living in own home – hired assistance required',
    );
    await type('Date of change', '11/15/2026');
    await press('Finish');
    expect(await screen.findByText('Select at least one source of funding')).toBeOnTheScreen();
    await tick('Publicly funded');
    await type('Monthly charge (per month)', '1200');
    await press('Finish');
    await waitFor(() => expect(r.getPathname()).toBe('/checkin/complete'));
    expect(screen.getByText('3-month check in completed')).toBeOnTheScreen();

    const [saved] = await client.listQuestionnaires();
    expect(saved).toMatchObject({
      kind: 'checkin',
      answers: {
        employment: {
          changed: false,
          timeOffPaidWork: { none: false, days: 2, hours: 3.5 },
          income: '$40,000-$59,999',
        },
        homemaking: {
          homemaking: { none: true },
          volunteering: { none: false, days: 0, hours: 4 },
        },
        caregiving: {
          role: 'I was NOT a primary caregiver and now I AM a primary caregiver',
          changeDate: '2026-10-01',
          reason: 'A relative moved in',
          provided: { none: true },
        },
        assistance: {
          received: true,
          activities: [{ activity: 'Housework', hours: 6, workHours: 0, kneeRelated: true }],
        },
        living: {
          changed: true,
          kneeRelated: true,
          status: 'Living in own home – hired assistance required',
          changeDate: '2026-11-15',
          funding: ['Publicly funded'],
          monthlyChargeCents: 120000,
        },
      },
    });
    // Unasked questions are left out, not saved as blanks.
    expect(saved?.kind === 'checkin' && saved.answers.employment.status).toBeUndefined();
    expect(saved?.kind === 'checkin' && saved.answers.living.assistedLivingType).toBeUndefined();
  });

  it('goes back step by step after "Continue questionnaire", then home', async () => {
    const r = await renderFlow(createMockEmpowerClient(), '/');
    // As Home's "Continue questionnaire" does: straight to the step, with Home below it.
    await act(() => router.push('/checkin/caregiving'));
    await waitFor(() => expect(r.getPathname()).toBe('/checkin/caregiving'));
    await press('Go back');
    await waitFor(() => expect(r.getPathname()).toBe('/checkin/homemaking'));
    await press('Go back');
    await waitFor(() => expect(r.getPathname()).toBe('/checkin'));
    await press('Return Home');
    await waitFor(() => expect(r.getPathname()).toBe('/'));
  });

  it('keeps what was typed on the step when leaving with the close button', async () => {
    const r = await renderFlow(createMockEmpowerClient(), '/checkin');
    await type(`${TIME_OFF_WORK}: days`, '3');
    await press('Close');
    await press('Yes, exit');
    await waitFor(() => expect(r.getPathname()).toBe('/'));
    await act(() => router.push('/checkin'));
    await waitFor(() => expect(r.getPathname()).toBe('/checkin'));
    expect(screen.getByLabelText(`${TIME_OFF_WORK}: days`)).toHaveDisplayValue('3');
  });
});
