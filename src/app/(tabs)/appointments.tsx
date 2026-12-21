import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAppointments } from '@/api/appointments';
import { useVisits } from '@/api/visits';
import { AppointmentRow } from '@/components/appointment-row';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { appointmentItems, upcomingAppointments } from '@/domain/appointment';
import { colors, space } from '@/theme/tokens';

/**
 * The Appointments tab: the participant's upcoming appointments, and "Add appointment". Home reminds them on the
 * day of each one. Referral appointments from earlier visits are listed too.
 */
export default function Appointments() {
  const { appointments, outcomes, unreadable, loading, error, reload } = useAppointments();
  const { visits } = useVisits();
  const upcoming = upcomingAppointments(appointmentItems(appointments, visits), outcomes);

  return (
    <Screen inTabs>
      <Text variant="title" accessibilityRole="header">
        Your Appointments
      </Text>
      <View>
        <Button
          label="Add appointment"
          icon="add"
          onPress={() => router.push('/appointment/new')}
        />
      </View>

      <View style={styles.list}>
        <Text style={styles.heading} accessibilityRole="header">
          Upcoming
        </Text>
        {loading ? <ActivityIndicator color={colors.blue500} /> : null}
        {error ? <LoadError message={error} onRetry={reload} retrying={loading} /> : null}
        {unreadable > 0 ? (
          <Text variant="muted">
            {unreadable === 1 ? '1 saved appointment' : `${unreadable} saved appointments`}{' '}
            couldn&apos;t be shown in the app. Please let the study team know.
          </Text>
        ) : null}
        {!loading && !error && upcoming.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="calendar" size={44} color={colors.muted} />
            <Text variant="muted" style={styles.emptyText}>
              You have no upcoming appointments. Add your healthcare appointments, and on the day
              we&apos;ll remind you to record the visit and its costs.
            </Text>
          </View>
        ) : null}
        {upcoming.map((item) => (
          <AppointmentRow key={item.ref} item={item} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space[12], marginTop: space[16] },
  heading: { fontFamily: 'Inter-600', lineHeight: 22 },
  empty: { alignItems: 'center', gap: space[16], paddingVertical: space[16] },
  emptyText: { textAlign: 'center' },
});
