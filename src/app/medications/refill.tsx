import { useLocalSearchParams } from 'expo-router';

import { MedicationForm } from '@/components/medication-form';

export default function Refill() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <MedicationForm mode="refill" fromIntake={from === 'intake'} />;
}
