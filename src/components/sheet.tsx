import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, space } from '@/theme/tokens';

import { Icon } from './icon';
import { Text } from './text';

/**
 * A panel that slides up from the bottom of the screen over a dimmed page, for choosing from a
 * list or a calendar. On a phone this is easier to reach with a thumb than a pop-up next to the
 * field, which is what the prototype shows in a desktop browser. Tapping outside, the close
 * button, or Android's back button closes it.
 */
export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
          // Screen readers use the close button instead; this is only for tapping outside.
          importantForAccessibility="no"
          accessibilityElementsHidden
        />
        {/* Keeps the panel's content above the home indicator on phones without a button. */}
        <SafeAreaView
          edges={['bottom']}
          style={styles.panel}
          role="dialog"
          aria-label={title}
          aria-modal
        >
          <View style={styles.header}>
            <Text variant="label" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={12}
              onPress={onClose}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Icon name="close" size={14} color={colors.text} />
            </Pressable>
          </View>
          {children}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.33)' },
  panel: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '80%',
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.card * 2,
    borderTopRightRadius: radius.card * 2,
    paddingTop: space[16],
    paddingBottom: space[16],
    paddingHorizontal: space[20],
    gap: space[12],
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[12], minHeight: 32 },
  title: { flex: 1 },
  pressed: { opacity: 0.6 },
});
