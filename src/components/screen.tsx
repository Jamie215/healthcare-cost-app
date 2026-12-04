import { router, useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, space } from '@/theme/tokens';

import { Text } from './text';

type Props = {
  children: ReactNode;
  footer?: ReactNode;
  /** Show a "Go back" control above the content. The app has no native header. */
  back?: boolean;
  /** The screen sits above the tab bar, which already keeps clear of the bottom edge. */
  inTabs?: boolean;
};

/** Scrolling page with a footer pinned to the bottom, matching the prototype's form layout. */
export function Screen({ children, footer, back, inTabs }: Props) {
  const focused = useIsFocused();
  // In a browser, the tab navigator only moves other tabs' screens behind the current one,
  // where screen readers and the Tab key still reach them. Hiding them fixes that and keeps
  // their state. Phones detach hidden screens already.
  const hidden = Platform.OS === 'web' && !focused;
  return (
    <SafeAreaView
      style={[styles.safe, hidden && styles.hidden]}
      edges={inTabs ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={12}
              onPress={() => router.back()}
              style={({ pressed }) => [styles.back, pressed && styles.pressed]}
            >
              <Text variant="label" style={styles.backText}>
                ‹ Go back
              </Text>
            </Pressable>
          ) : null}
          {children}
        </View>
      </ScrollView>
      {footer ? (
        <View style={styles.footer}>
          <View style={styles.column}>{footer}</View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

/** The prototype's side margin: content starts 33 points from each edge of a 402-point phone. */
const SIDE_MARGIN = 33;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  hidden: { display: 'none' },
  content: {
    paddingHorizontal: SIDE_MARGIN,
    paddingTop: space[24],
    paddingBottom: space[32],
    alignItems: 'center',
  },
  // Cap content at the prototype's 336-point column, so web reviews look like the phone.
  column: { width: '100%', maxWidth: 402 - 2 * SIDE_MARGIN, gap: space[24] },
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  backText: { color: colors.blue500 },
  pressed: { opacity: 0.6 },
  footer: {
    padding: space[16],
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
});
