import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** Adding an appointment, and one appointment's details. The list is a tab. */
export default function AppointmentsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
      <Stack.Screen name="new" options={{ title: 'Add an appointment' }} />
      <Stack.Screen name="[id]" options={{ title: 'Appointment' }} />
    </Stack>
  );
}
