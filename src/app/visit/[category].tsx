import { router, useLocalSearchParams } from 'expo-router';

import { useAppointments } from '@/api/appointments';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { VisitForm } from '@/components/visit-form';
import { isVisitCategory } from '@/data/visit-types';
import type { Visit } from '@/domain/visit';

type Params = {
  category: string;
  type?: string;
  /** The appointment this visit is logged for (an id, or `referral:<visit id>`). */
  appointment?: string;
  /** Filled in from an appointment or a place: the date (YYYY-MM-DD) and the place's name. */
  date?: string;
  place?: string;
};

export default function VisitDetailsRoute() {
  const { category, type, appointment, date, place } = useLocalSearchParams<Params>();
  const { recordOutcome } = useAppointments();
  if (!isVisitCategory(category)) {
    return (
      <Screen header={{ title: 'Healthcare visit details', leading: 'close' }}>
        <Text variant="error">Unknown visit category.</Text>
      </Screen>
    );
  }

  const onSaved = async (visit: Visit) => {
    if (appointment) {
      // The visit is already saved. If this fails, Home asks "Did you go?" again later, which
      // is better than telling the participant their visit wasn't saved.
      await recordOutcome({
        appointmentRef: appointment,
        outcome: 'logged',
        visitId: visit.id,
      }).catch(() => undefined);
    }
    router.replace('/visit/saved');
  };

  return (
    <VisitForm category={category} visitType={type} prefill={{ date, place }} onSaved={onSaved} />
  );
}
