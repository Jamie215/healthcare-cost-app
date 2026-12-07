import { Stack } from 'expo-router';

import { LabelPhotoProvider } from '@/components/label-photo';
import { colors } from '@/theme/tokens';

/** The medication screens, as in the prototype's "Add medications" flow. */
export default function MedicationsLayout() {
  return (
    <LabelPhotoProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
        <Stack.Screen name="index" options={{ title: 'Add medications' }} />
        <Stack.Screen name="new" options={{ title: 'Add a new medication' }} />
        <Stack.Screen name="refill" options={{ title: 'Add a refill' }} />
        <Stack.Screen name="upload" options={{ title: 'Upload label' }} />
        <Stack.Screen name="review" options={{ title: 'Review information' }} />
        <Stack.Screen name="saved" options={{ title: 'Medication saved' }} />
      </Stack>
    </LabelPhotoProvider>
  );
}
