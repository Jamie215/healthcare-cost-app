import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { NotificationCard } from '@/components/card';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { space } from '@/theme/tokens';

/** Shown after a visit is saved, as in the prototype, with a nudge to log medications. */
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
      <NotificationCard
        title="Did you get any medications?"
        description="Log your medications to keep track of what you're taking and the costs"
        actionLabel="Log a medication"
        onPress={() => router.replace('/medications')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: space[24], paddingTop: space[32] },
  image: { width: 143, height: 143 },
  message: { fontFamily: 'Inter-600', fontSize: 20, lineHeight: 24, textAlign: 'center' },
});
