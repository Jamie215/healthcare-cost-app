import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** The appointment screens: the list, adding one, and one appointment's details. */
export default function AppointmentsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
      <Stack.Screen name="index" options={{ title: 'Your appointments' }} />
      <Stack.Screen name="new" options={{ title: 'Add an appointment' }} />
      <Stack.Screen name="[id]" options={{ title: 'Appointment' }} />
    </Stack>
  );
}
