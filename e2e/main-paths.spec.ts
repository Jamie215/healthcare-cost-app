import { expect, test, type Page } from '@playwright/test';

/*
 * The participant's main paths, end to end, on the demo participant. All data is fictional.
 */

/** Today as the date boxes take it: MM/DD/YYYY. */
function todayTyped() {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getMonth() + 1)}/${two(d.getDate())}/${d.getFullYear()}`;
}

/** Answers a Yes/No question by its wording. */
async function answer(page: Page, question: RegExp, choice: 'Yes' | 'No') {
  await page
    .getByRole('radiogroup', { name: question })
    .getByRole('radio', { name: choice })
    .click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Add a cost' })).toBeVisible();
});

test('records a pharmacy visit with an expense, and shows it in the totals', async ({ page }) => {
  await page.getByRole('button', { name: 'Add a cost' }).click();
  await page.getByRole('button', { name: /^Healthcare visit/ }).click();
  await page.getByRole('button', { name: 'Pharmacy', exact: true }).click();

  // Nothing is answered at first, and every question must be answered.
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Enter a date as MM/DD/YYYY')).toBeVisible();
  await expect(page.getByText('Choose Yes or No')).toBeVisible();

  await page.getByRole('textbox', { name: 'Date of visit' }).fill(todayTyped());
  await answer(page, /tests\/imaging/, 'No');
  await page.getByRole('button', { name: 'Next' }).click();

  // The expense follow-up appears only after Yes.
  await expect(page.getByRole('button', { name: 'Add expense' })).toBeHidden();
  await answer(page, /other expenses/, 'Yes');
  await page.getByRole('button', { name: 'Add expense' }).click();
  await page.getByRole('button', { name: 'Expense 1 type' }).click();
  await page
    .getByRole('dialog', { name: 'Expense 1 type' })
    .getByRole('radio', { name: 'Parking' })
    .click();
  await page.getByRole('textbox', { name: 'Expense 1 cost' }).fill('12.50');
  await answer(page, /assistance from a relative/, 'No');
  await page.getByRole('button', { name: 'Save visit' }).click();

  await expect(page.getByRole('heading', { name: 'Visit saved' })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();

  // Home's month total, then the entry on the Costs tab.
  await expect(page.getByLabel('Out-of-pocket costs this month')).toContainText('$12.50');
  await page.getByRole('tab', { name: 'Costs' }).click();
  await expect(page.getByRole('button', { name: /^Pharmacy, .*\$12\.50$/ })).toBeVisible();
});

test('adds a new medication paid out of pocket', async ({ page }) => {
  await page.getByRole('button', { name: 'Add a cost' }).click();
  await page.getByRole('button', { name: /^Medication/ }).click();
  await page.getByRole('button', { name: 'Add medication' }).click();
  // Refill waits until a medication has been logged.
  await expect(page.getByRole('button', { name: /^Refill/ })).toBeDisabled();
  await page.getByRole('button', { name: /^New medication/ }).click();

  await page.getByRole('textbox', { name: 'Name of medication' }).fill('Aspirin');
  await page.getByRole('textbox', { name: 'Dose', exact: true }).fill('81');
  await page.getByRole('button', { name: 'Dose unit' }).click();
  await page.getByRole('dialog', { name: 'Dose unit' }).getByRole('radio', { name: 'mg' }).click();
  await page.getByRole('textbox', { name: 'Pills per dose' }).fill('1');
  await page.getByRole('textbox', { name: 'Doses per day' }).fill('1');
  await page.getByRole('checkbox', { name: 'Taken daily' }).click();

  // The out-of-pocket cost is asked only after "Out of pocket".
  const cost = page.getByRole('textbox', { name: 'Out-of-pocket cost for this medication' });
  await expect(cost).toBeHidden();
  await page.getByRole('button', { name: /^Type of cost/ }).click();
  const costTypes = page.getByRole('dialog', { name: /^Type of cost/ });
  await costTypes.getByRole('checkbox', { name: 'Out of pocket' }).click();
  await costTypes.getByRole('button', { name: 'Done' }).click();
  await cost.fill('9.99');
  await page.getByRole('button', { name: 'Add medication' }).click();

  await expect(page.getByRole('heading', { name: 'Medication saved' })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByLabel('Out-of-pocket costs this month')).toContainText('$9.99');
});

test('finishes the intake questionnaire, and Home stops asking for it', async ({ page }) => {
  await page.getByRole('button', { name: 'Start questionnaire' }).click();
  await expect(page.getByText('Step 1 out of 2')).toBeVisible();

  await answer(page, /actively employed/, 'No');
  // A follow-up after the answer that opens it.
  await answer(page, /retired/, 'Yes');
  await page.getByRole('button', { name: /household income/ }).click();
  await page
    .getByRole('dialog', { name: /household income/ })
    .getByRole('radio', { name: 'Prefer not to answer' })
    .click();
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByText('Step 2 out of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { name: 'Intake questions completed' })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();

  await expect(page.getByRole('button', { name: 'Add a cost' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Complete your intake questions' })).toBeHidden();
});

test('suggests a visit at a pretend health place, with the OpenStreetMap credit', async ({
  page,
}) => {
  // A computer's browser can't say where it is precisely enough, so use the demo control.
  await page.getByRole('tab', { name: 'Account' }).click();
  await page
    .getByRole('radiogroup', { name: "Pretend I'm at a health place" })
    .getByRole('radio', { name: 'Maple Street Pharmacy' })
    .click();
  await page.getByRole('tab', { name: 'Home' }).click();

  // With its (fictional) address from OpenStreetMap's labels.
  await expect(
    page.getByText(/You seem to be at Maple Street Pharmacy, 120 Maple Street, Northgate\./),
  ).toBeVisible();
  // The credit OpenStreetMap's licence asks for, linked to its copyright page in a new tab.
  const credit = page.getByRole('link', { name: '© OpenStreetMap' });
  await expect(credit).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
  await expect(credit).toHaveAttribute('target', '_blank');
  await page.getByRole('button', { name: 'Log visit' }).click();

  // The pharmacy form, already dated today.
  await expect(page.getByRole('heading', { name: 'Healthcare visit details' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Date of visit' })).toHaveValue(todayTyped());
});
