import { useLocalSearchParams } from 'expo-router';

import { useMedications } from '@/api/medications';
import { EntryDetailsScreen } from '@/components/detail-list';
import { medicationCents, medicationUnknownCount } from '@/domain/costs';
import { medicationDetails } from '@/domain/entry-details';
import { medicationTitle } from '@/domain/medication';

/** A saved medication, opened from Recent Costs or the Costs tab. Read only for now. */
export default function MedicationEntry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { medications, loading, error } = useMedications();
  const medication = medications.find((m) => m.id === id);
  return (
    <EntryDetailsScreen
      title={medication ? medicationTitle(medication) : 'Medication'}
      loading={loading}
      error={error}
      sections={medication ? medicationDetails(medication) : null}
      paid={{
        cents: medication ? medicationCents(medication) : 0,
        unknownCount: medication ? medicationUnknownCount(medication) : 0,
      }}
    />
  );
}
