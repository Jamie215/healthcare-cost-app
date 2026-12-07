import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { createMockEmpowerClient, EmpowerProvider, type EmpowerClient } from '@/api/empower';
import { MedicationsProvider } from '@/api/medications';
import Upload from '@/app/medications/upload';
import { LabelPhotoProvider } from '@/components/label-photo';
import { MedicationForm, type MedicationFormMode } from '@/components/medication-form';
import type { Medication } from '@/domain/medication';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), dismissTo: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
}));

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

// A fictional earlier entry, for refills.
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

async function renderForm(client: EmpowerClient, mode: MedicationFormMode) {
  const onSaved = jest.fn();
  await render(
    <EmpowerProvider client={client}>
      <MedicationsProvider>
        <LabelPhotoProvider>
          <MedicationForm mode={mode} onSaved={onSaved} />
        </LabelPhotoProvider>
      </MedicationsProvider>
    </EmpowerProvider>,
  );
  return onSaved;
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

async function fillDetails() {
  await type('Dose', '325');
  await press('Dose unit');
  await fireEvent.press(screen.getByRole('radio', { name: 'mg' }));
  await type('Pills per dose', '1');
  await type('Doses per day', '2');
}

describe('MedicationForm', () => {
  it('asks every question before saving', async () => {
    const client = createMockEmpowerClient();
    const onSaved = await renderForm(client, 'new');
    await press('Add medication');
    expect(await screen.findByText('Enter the name of the medication')).toBeOnTheScreen();
    expect(screen.getByText('Select at least one type of cost')).toBeOnTheScreen();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('saves a new medication, with the out-of-pocket cost after "Out of pocket"', async () => {
    const client = createMockEmpowerClient();
    const onSaved = await renderForm(client, 'new');
    expect(screen.getByText(/^1\. Name of medication/)).toBeOnTheScreen();
    await type('Name of medication', 'asp');
    await press('Aspirin');
    await fillDetails();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Taken daily' }));
    expect(screen.getByLabelText('How many days?')).not.toBeEnabled();

    expect(screen.queryByLabelText('Out-of-pocket cost for this medication')).not.toBeOnTheScreen();
    await press('Type of cost (select all that apply)');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'OHIP' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Out of pocket' }));
    await press('Done');
    expect(screen.getByText(/^7a\. Out-of-pocket cost for this medication/)).toBeOnTheScreen();
    await type('Out-of-pocket cost for this medication', '12.50');
    await press('Add medication');

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [saved] = (await client.listMedications()).medications;
    expect(saved).toMatchObject({
      name: 'Aspirin',
      takenDaily: true,
      costTypes: ['OHIP', 'Out of pocket'],
      outOfPocketCents: 1250,
      source: 'typed',
    });
    expect(saved?.days).toBeUndefined();
  });

  it('starts a refill from the earlier entry', async () => {
    const client = createMockEmpowerClient({ medications: [ASPIRIN] });
    const onSaved = await renderForm(client, 'refill');
    expect(screen.queryByLabelText('Pills per dose')).not.toBeOnTheScreen();
    await press('Select a previously logged medication to record a refill');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Aspirin' }));
    expect(screen.getByText(/We've filled in your previous details/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Doses per day')).toHaveDisplayValue('2');

    await press('Type of cost (select all that apply)');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Private insurance' }));
    await press('Done');
    await press('Add medication');
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const { medications } = await client.listMedications();
    expect(medications).toHaveLength(2);
    expect(medications.find((m) => m.source === 'refill')).toMatchObject({
      name: 'Aspirin',
      dosesPerDay: 2,
      costTypes: ['Private insurance'],
    });
  });

  it('goes back to the intake after saving, when opened from it', async () => {
    const client = createMockEmpowerClient({ medications: [ASPIRIN] });
    await render(
      <EmpowerProvider client={client}>
        <MedicationsProvider>
          <LabelPhotoProvider>
            <MedicationForm mode="refill" fromIntake />
          </LabelPhotoProvider>
        </MedicationsProvider>
      </EmpowerProvider>,
    );
    await press('Select a previously logged medication to record a refill');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Aspirin' }));
    await press('Type of cost (select all that apply)');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'OHIP' }));
    await press('Done');
    // The prototype's intake names the button "Save medication".
    await press('Save medication');
    await waitFor(() => expect(router.dismissTo).toHaveBeenCalledWith('/intake/medications'));
  });

  it('suggests medications already logged first, on both name questions', async () => {
    const client = createMockEmpowerClient({ medications: [ASPIRIN] });
    await renderForm(client, 'label');
    await fireEvent(screen.getByLabelText('Medication Name'), 'focus');
    expect(await screen.findByText('You entered this before')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Medication Name'), 'advil');
    await press('Ibuprofen (Advil)');
    expect(screen.getByLabelText('Medication Name')).toHaveDisplayValue('Ibuprofen (Advil)');
    await fireEvent.changeText(screen.getByLabelText('Medication Name'), 'Zz');
    expect(screen.getByText(/No suggestions found/)).toBeOnTheScreen();
  });

  it('says so when there is nothing to refill yet', async () => {
    await renderForm(createMockEmpowerClient(), 'refill');
    expect(await screen.findByText(/You haven't logged any medications yet/)).toBeOnTheScreen();
  });
});

describe('Upload label', () => {
  beforeEach(() => jest.clearAllMocks());

  async function renderUpload() {
    await render(
      <LabelPhotoProvider>
        <Upload />
      </LabelPhotoProvider>,
    );
  }

  it('asks for a photo before going on', async () => {
    await renderUpload();
    await press('Next');
    expect(
      screen.getByText('Choose or take a medication label photo to continue.'),
    ).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('shows the chosen photo, then goes on to the review', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///label.jpg', width: 100, height: 100 }],
    });
    await renderUpload();
    await press('Choose from photos');
    expect(await screen.findByLabelText('Your photo of the medication label')).toBeOnTheScreen();
    await press('Next');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/medications/review', params: {} });
  });

  it('explains when the camera is not allowed', async () => {
    jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({
      granted: false,
    } as ImagePicker.CameraPermissionResponse);
    await renderUpload();
    await press('Take photo');
    expect(await screen.findByText(/The app needs the camera/)).toBeOnTheScreen();
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  });
});
