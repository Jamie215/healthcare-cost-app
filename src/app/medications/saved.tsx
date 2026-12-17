import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DoneScreen } from '@/components/done-screen';
import { leaveFlow } from '@/components/leave-flow';
import { Text } from '@/components/text';
import { colors, space } from '@/theme/tokens';

/** Shown after a medication is saved, as in the prototype. */
export default function MedicationSaved() {
  return (
    <DoneScreen
      title="Medication saved"
      message="Your medications have been added"
      footer={
        <View style={styles.footer}>
          <Button label="Add another medication" onPress={() => router.dismissTo('/medications')} />
          <Pressable
            accessibilityRole="button"
            onPress={leaveFlow}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          >
            <Text variant="button" style={styles.linkText}>
              Done
            </Text>
          </Pressable>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  footer: { width: '100%', gap: space[8] },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: colors.blue500 },
  pressed: { opacity: 0.6 },
});
