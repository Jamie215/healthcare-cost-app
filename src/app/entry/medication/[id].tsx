import { useLocalSearchParams } from 'expo-router';

import { useMedications } from '@/api/medications';
import { EntryDetailsScreen } from '@/components/detail-list';
import { medicationCents, medicationDate, medicationUnknownItems } from '@/domain/costs';
import { medicationDetails, medicationHeading } from '@/domain/entry-details';

/** A saved medication, opened from the Costs tab. Read only. */
export default function MedicationEntry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { medications, loading, error } = useMedications();
  const medication = medications.find((m) => m.id === id);
  const heading = medication
    ? medicationHeading(medication, medicationDate(medication))
    : undefined;
  return (
    <EntryDetailsScreen
      title={heading?.title ?? 'Medication'}
      subtitle={heading?.subtitle}
      loading={loading}
      error={error}
      sections={medication ? medicationDetails(medication) : null}
      paid={{
        cents: medication ? medicationCents(medication) : 0,
        unknownItems: medication ? medicationUnknownItems(medication) : [],
      }}
    />
  );
}
