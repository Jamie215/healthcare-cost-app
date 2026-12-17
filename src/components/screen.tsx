import { router, useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, space } from '@/theme/tokens';

import { Icon } from './icon';
import { leaveFlow } from './leave-flow';
import { Text } from './text';

type Header = {
  title: string;
  /**
   * "back" (←) returns to the previous screen; "close" (✕) leaves the whole task for Home,
   * as on the prototype's forms. Leave it out for no control.
   */
  leading?: 'back' | 'close';
  /** Replaces what the leading control does, such as asking before leaving a questionnaire. */
  onLeading?: () => void;
};

type Props = {
  children: ReactNode;
  footer?: ReactNode;
  /** A fixed bar above the content with a title. The app has no native header. */
  header?: Header;
  /** The screen sits above the tab bar, which already keeps clear of the bottom edge. */
  inTabs?: boolean;
  /** Changing this starts the content again from the top, as when a form turns a page. */
  page?: string;
};

/** Scrolling page with a footer pinned to the bottom, matching the prototype's form layout. */
export function Screen({ children, footer, header, inTabs, page }: Props) {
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
      {header ? <ScreenHeader {...header} /> : null}
      <ScrollView
        key={page}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.column}>{children}</View>
      </ScrollView>
      {footer ? (
        <View style={styles.footer}>
          <View style={styles.column}>{footer}</View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function ScreenHeader({ title, leading, onLeading }: Header) {
  const back = leading === 'back';
  return (
    <View style={styles.header}>
      <View style={styles.headerSide}>
        {leading ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={back ? 'Go back' : 'Close'}
            hitSlop={8}
            onPress={onLeading ?? (() => (back ? router.back() : leaveFlow()))}
            style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}
          >
            <Icon name={back ? 'back' : 'close'} size={back ? 16 : 14} color={colors.text} />
          </Pressable>
        ) : null}
      </View>
      <Text variant="button" accessibilityRole="header" style={styles.headerTitle}>
        {title}
      </Text>
      {/* Balances the leading control, so the title sits in the middle. */}
      <View style={styles.headerSide} />
    </View>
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
  pressed: { opacity: 0.6 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: space[24],
  },
  headerSide: { width: 44 },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 16 },
  // As in the prototype, buttons sit on the page colour at the bottom of the screen.
  footer: {
    paddingHorizontal: SIDE_MARGIN,
    paddingTop: space[16],
    paddingBottom: space[24],
    backgroundColor: colors.page,
    alignItems: 'center',
  },
});
