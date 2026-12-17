import { useLocalSearchParams } from 'expo-router';

import { useVisits } from '@/api/visits';
import { EntryDetailsScreen } from '@/components/detail-list';
import { visitTotalCents, visitUnknownItems } from '@/domain/costs';
import { visitDetails, visitHeading } from '@/domain/entry-details';

/** A saved healthcare visit, opened from the Costs tab. Read only. */
export default function VisitEntry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { visits, loading, error } = useVisits();
  const visit = visits.find((v) => v.id === id);
  const heading = visit ? visitHeading(visit) : undefined;
  return (
    <EntryDetailsScreen
      title={heading?.title ?? 'Healthcare visit'}
      subtitle={heading?.subtitle}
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
