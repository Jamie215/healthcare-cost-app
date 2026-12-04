import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { Text } from './text';

export type MenuChoice = { label: string; onPress: () => void; disabled?: boolean };

/**
 * The short list that opens under an expandable button, such as "Add a cost" (Healthcare
 * visit, Medication) or "Add medication" (New medication, Refill), as in the prototype.
 */
export function Menu({
  choices,
  align = 'start',
}: {
  choices: readonly MenuChoice[];
  /** "stretch" makes it as wide as the button above it. */
  align?: 'start' | 'stretch';
}) {
  return (
    <View style={[styles.menu, align === 'stretch' && styles.stretch]}>
      {choices.map((c, i) => (
        <Pressable
          key={c.label}
          accessibilityRole="button"
          aria-disabled={c.disabled}
          disabled={c.disabled}
          onPress={c.onPress}
          style={({ pressed }) => [styles.item, i > 0 && styles.divider, pressed && styles.pressed]}
        >
          <Text variant="muted" style={c.disabled && styles.disabled}>
            {c.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    alignSelf: 'flex-start',
    minWidth: 166,
    marginTop: -1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.button,
    overflow: 'hidden',
  },
  stretch: { alignSelf: 'stretch' },
  item: { minHeight: 44, justifyContent: 'center', alignItems: 'center', padding: space[12] },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  pressed: { backgroundColor: colors.selectedTab },
  disabled: { opacity: 0.5 },
});
