import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { space } from '@/theme/tokens';

/**
 * Shown after a visit is saved, as in the prototype. Its "Did you get any medications?"
 * card waits for the medication flow.
 */
export default function VisitSaved() {
  return (
    <Screen
      header={{ title: 'Visit saved' }}
      footer={<Button label="Back to Home" onPress={() => router.dismissTo('/')} />}
    >
      <View style={styles.body}>
        {/* Decorative: the heading says what happened. */}
        <Image
          source={require('@/assets/images/visit-saved.png')}
          style={styles.image}
          accessible={false}
        />
        <Text style={styles.message} accessibilityRole="header" accessibilityLiveRegion="polite">
          Your visit has been added
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: space[24], paddingTop: space[32] },
  image: { width: 143, height: 143 },
  message: { fontFamily: 'Inter-600', fontSize: 20, lineHeight: 24, textAlign: 'center' },
});
