import { useLocalSearchParams } from 'expo-router';

import { MedicationForm } from '@/components/medication-form';

export default function NewMedication() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <MedicationForm mode="new" fromIntake={from === 'intake'} />;
}
