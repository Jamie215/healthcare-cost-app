import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** The 3-month check-in: five steps, then "Check in questionnaire complete". */
export default function CheckinLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
      <Stack.Screen name="index" options={{ title: 'Check-in: employment' }} />
      <Stack.Screen name="homemaking" options={{ title: 'Check-in: homemaking' }} />
      <Stack.Screen name="caregiving" options={{ title: 'Check-in: caregiving' }} />
      <Stack.Screen name="assistance" options={{ title: 'Check-in: assistance from others' }} />
      <Stack.Screen name="living" options={{ title: 'Check-in: living status' }} />
      <Stack.Screen name="complete" options={{ title: 'Check in questionnaire complete' }} />
    </Stack>
  );
}
