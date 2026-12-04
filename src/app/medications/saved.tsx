import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { colors, space } from '@/theme/tokens';

/** Shown after a medication is saved, as in the prototype. */
export default function MedicationSaved() {
  return (
    <Screen
      header={{ title: 'Medication saved', leading: 'close' }}
      footer={
        <View style={styles.footer}>
          <Button label="Add another medication" onPress={() => router.dismissTo('/medications')} />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.dismissTo('/')}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          >
            <Text variant="button" style={styles.linkText}>
              Back to Home
            </Text>
          </Pressable>
        </View>
      }
    >
      <View style={styles.body}>
        {/* Decorative: the heading says what happened. */}
        <Image
          source={require('@/assets/images/visit-saved.png')}
          style={styles.image}
          accessible={false}
        />
        <Text style={styles.message} accessibilityRole="header" accessibilityLiveRegion="polite">
          Your medications have been added
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: space[24], paddingTop: space[32] },
  image: { width: 143, height: 143 },
  message: { fontFamily: 'Inter-600', fontSize: 20, lineHeight: 24, textAlign: 'center' },
  footer: { width: '100%', gap: space[8] },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: colors.blue500 },
  pressed: { opacity: 0.6 },
});
