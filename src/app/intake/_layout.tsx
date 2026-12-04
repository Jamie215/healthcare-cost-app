import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** The intake questionnaire: employment, then medications, then "Intake complete". */
export default function IntakeLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
      <Stack.Screen name="index" options={{ title: 'Intake questionnaire: employment' }} />
      <Stack.Screen name="medications" options={{ title: 'Intake questionnaire: medications' }} />
      <Stack.Screen name="complete" options={{ title: 'Intake complete' }} />
    </Stack>
  );
}
