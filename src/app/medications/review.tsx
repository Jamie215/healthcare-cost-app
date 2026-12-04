import { useLocalSearchParams } from 'expo-router';

import { MedicationForm } from '@/components/medication-form';

/** After "Upload label": the participant types the label's details, with the photo above. */
export default function Review() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <MedicationForm mode="label" fromIntake={from === 'intake'} />;
}
