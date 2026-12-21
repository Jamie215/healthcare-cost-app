import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';

import { Button } from './button';
import { Text } from './text';

/**
 * A list that couldn't load: the message, and "Try again" to download it again. Without the
 * button, a weak connection would leave the participant closing and reopening the app.
 */
export function LoadError({
  message,
  onRetry,
  retrying = false,
}: {
  message: string;
  onRetry: () => void;
  /** True while the list is downloading again: the button waits, so it isn't pressed twice. */
  retrying?: boolean;
}) {
  return (
    <View style={styles.box}>
      <Text variant="error" accessibilityRole="alert">
        {message}
      </Text>
      <View style={styles.button}>
        <Button
          label={retrying ? 'Trying again…' : 'Try again'}
          variant="secondary"
          size="compact"
          onPress={onRetry}
          disabled={retrying}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space[8] },
  // Compact buttons fit their label rather than stretching across the card.
  button: { alignItems: 'flex-start' },
});
