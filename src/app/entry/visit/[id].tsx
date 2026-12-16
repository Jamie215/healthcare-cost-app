import { useLocalSearchParams } from 'expo-router';

import { useVisits } from '@/api/visits';
import { EntryDetailsScreen } from '@/components/detail-list';
import { visitTotalCents, visitUnknownItems } from '@/domain/costs';
import { visitDetails } from '@/domain/entry-details';

/** A saved healthcare visit, opened from Recent Costs or the Costs tab. Read only for now. */
export default function VisitEntry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { visits, loading, error } = useVisits();
  const visit = visits.find((v) => v.id === id);
  return (
    <EntryDetailsScreen
      title={visit ? (visit.hospitalName ?? visit.visitType) : 'Healthcare visit'}
      loading={loading}
      error={error}
      sections={visit ? visitDetails(visit) : null}
      paid={{
        cents: visit ? visitTotalCents(visit) : 0,
        unknownItems: visit ? visitUnknownItems(visit) : [],
      }}
    />
  );
}
