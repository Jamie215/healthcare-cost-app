import { useLocalSearchParams } from 'expo-router';

import { useMedications } from '@/api/medications';
import { EntryDetailsScreen } from '@/components/detail-list';
import { medicationCents, medicationDate, medicationUnknownItems } from '@/domain/costs';
import { formatLongDate } from '@/domain/dates';
import { medicationDetails } from '@/domain/entry-details';
import { medicationTitle } from '@/domain/medication';

/** A saved medication, opened from the Costs tab. Read only. */
export default function MedicationEntry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { medications, loading, error } = useMedications();
  const medication = medications.find((m) => m.id === id);
  return (
    <EntryDetailsScreen
      title={medication ? medicationTitle(medication) : 'Medication'}
      subtitle={
        medication ? `Medication · ${formatLongDate(medicationDate(medication))}` : undefined
      }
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
