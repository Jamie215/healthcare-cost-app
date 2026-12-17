import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { Text } from './text';

/** Icon for each tab, by route file name in src/app/(tabs)/. */
const TAB_ICONS: Record<string, IconName> = {
  index: 'home',
  costs: 'costs',
  appointments: 'calendar',
  account: 'account',
};

/**
 * The prototype's bottom bar: Home, Costs and Account, plus Appointments. The selected tab has a pale blue
 * background with a blue line on top, and a blue icon and label.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  // Pad each tab, not the bar, over the phone's home indicator: the selected tab's
  // highlight then reaches the bottom edge, as in the prototype.
  const bottom = { paddingBottom: Math.max(insets.bottom, space[12]) };
  return (
    <View style={styles.bar}>
      <View role="tablist" style={styles.row}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key]!;
          const label = options.title ?? route.name;
          const color = focused ? colors.blue500 : colors.muted;
          // Same steps as the library's own tab bar: announce the press so a screen can
          // react (for example, scroll to the top), then switch tabs.
          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              role="tab"
              aria-selected={focused}
              accessibilityLabel={label}
              onPress={onPress}
              style={[styles.tab, bottom, focused && styles.selected]}
            >
              <Icon name={TAB_ICONS[route.name] ?? 'home'} size={26} color={color} />
              <Text style={[styles.label, { color }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.page,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  // The prototype's tabs are 90 points wide, grouped in the middle of the screen. Four fixed
  // 90-point tabs and their gaps would be wider than a phone, so they share the width, up to 90.
  row: { flexDirection: 'row', justifyContent: 'center', gap: space[8] },
  tab: {
    flex: 1,
    maxWidth: 90,
    alignItems: 'center',
    gap: space[8],
    paddingTop: space[16],
    // Reserve the selected tab's top line on every tab so nothing shifts when it moves.
    borderTopWidth: 2,
    borderTopColor: 'transparent',
    marginTop: -1,
  },
  selected: { backgroundColor: colors.selectedTab, borderTopColor: colors.blue500 },
  label: { fontSize: 12, lineHeight: 16 },
});
