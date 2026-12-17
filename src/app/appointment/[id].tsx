import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAppointments } from '@/api/appointments';
import { useVisits } from '@/api/visits';
import { AddToCalendar } from '@/components/add-to-calendar';
import { logVisitFor } from '@/components/appointment-row';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import {
  appointmentItems,
  appointmentStatus,
  appointmentWhen,
  RECORD_VISIT_COSTS,
  type AppointmentStatus,
} from '@/domain/appointment';
import { formatLongDate } from '@/domain/dates';
import { colors, space } from '@/theme/tokens';

const STATUS_TEXT: Record<Exclude<AppointmentStatus, 'planned'>, string> = {
  logged: 'You recorded this visit.',
  didNotHappen: "You said this appointment didn't happen.",
  moved: 'You said this appointment moved to another date.',
};

/**
 * One appointment: what, where and when, and what to do about it. Nothing here changes the
 * appointment itself: each answer is saved as an outcome next to it (see the domain notes).
 */
export default function AppointmentDetails() {
  const { id, added } = useLocalSearchParams<{ id: string; added?: string }>();
  const { appointments, outcomes, loading, error, recordOutcome } = useAppointments();
  const { visits } = useVisits();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const item = appointmentItems(appointments, visits).find((i) => i.ref === id);
  const saved = appointments.find((a) => a.id === id);
  const status = item ? appointmentStatus(item.ref, outcomes) : 'planned';
  const referralVisit = id.startsWith('referral:')
    ? visits.find((v) => `referral:${v.id}` === id)
    : undefined;
  const loggedVisit = outcomes
    .filter((o) => o.appointmentRef === id && o.outcome === 'logged' && o.visitId)
    .at(-1)?.visitId;

  const didNotHappen = async () => {
    try {
      setSaving(true);
      setSaveError(null);
      await recordOutcome({ appointmentRef: id, outcome: 'didNotHappen' });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save your answer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen header={{ title: 'Appointment', leading: 'back' }}>
      {loading ? <ActivityIndicator color={colors.blue500} /> : null}
      {error ? <Text variant="error">{error}</Text> : null}
      {!loading && !error && !item ? (
        <Text variant="error">This appointment couldn&apos;t be found.</Text>
      ) : null}
      {item ? (
        <>
          {added ? (
            <Text accessibilityLiveRegion="polite">
              Appointment saved. We&apos;ll remind you on the day.
            </Text>
          ) : null}
          <Card style={styles.card}>
            <Text variant="title" accessibilityRole="header">
              {item.title}
            </Text>
            {item.place ? <Text>{item.place}</Text> : null}
            <Text>{appointmentWhen(item)}</Text>
            {referralVisit ? (
              <Text variant="muted">
                From the referral you recorded at your visit on {formatLongDate(referralVisit.date)}
                .
              </Text>
            ) : null}
          </Card>

          {status !== 'planned' ? <Text>{STATUS_TEXT[status]}</Text> : null}

          <View style={styles.actions}>
            {status === 'logged' && loggedVisit ? (
              <Button
                label="View the visit"
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: '/entry/visit/[id]', params: { id: loggedVisit } })
                }
              />
            ) : null}
            {status !== 'logged' ? (
              <Button
                label={status === 'planned' ? RECORD_VISIT_COSTS : 'I went: record visit costs'}
                variant={status === 'planned' ? 'primary' : 'secondary'}
                onPress={() => logVisitFor(item)}
              />
            ) : null}
            {status === 'planned' && saved ? <AddToCalendar appointment={saved} /> : null}
            {status === 'planned' ? (
              <>
                <Button
                  label="It moved to another date"
                  variant="secondary"
                  onPress={() =>
                    router.push({ pathname: '/appointment/new', params: { replaces: item.ref } })
                  }
                />
                <Button
                  label="It didn't happen"
                  variant="secondary"
                  onPress={didNotHappen}
                  disabled={saving}
                />
              </>
            ) : null}
          </View>
          {saveError ? (
            <Text variant="error" accessibilityRole="alert">
              {saveError}
            </Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[8] },
  actions: { gap: space[12] },
});
