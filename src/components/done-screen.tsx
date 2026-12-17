import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';

import { Button } from './button';
import { leaveFlow } from './leave-flow';
import { Screen } from './screen';
import { Text } from './text';

/**
 * The prototype's confirmation pages ("Visit saved", "Medication saved", "Intake complete"):
 * the tick illustration, a short message, and a way on ("Done" unless given), which returns to
 * the tab the participant started from. The prototype said "Back to Home".
 */
export function DoneScreen({
  title,
  message,
  footer,
  children,
}: {
  title: string;
  message: string;
  footer?: ReactNode;
  /** Anything else under the message, such as a suggestion card. */
  children?: ReactNode;
}) {
  return (
    <Screen header={{ title }} footer={footer ?? <Button label="Done" onPress={leaveFlow} />}>
      <View style={styles.body}>
        {/* Decorative: the heading says what happened. */}
        <Image
          source={require('@/assets/images/visit-saved.png')}
          style={styles.image}
          accessible={false}
        />
        <Text style={styles.message} accessibilityRole="header" accessibilityLiveRegion="polite">
          {message}
        </Text>
      </View>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: space[24], paddingTop: space[32] },
  image: { width: 143, height: 143 },
  message: { fontFamily: 'Inter-600', fontSize: 20, lineHeight: 24, textAlign: 'center' },
});
