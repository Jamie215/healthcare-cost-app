import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { Sheet } from './sheet';
import { Text } from './text';

export type ActionChoice = {
  label: string;
  /** One line under the label, saying what the choice covers. */
  description?: string;
  icon?: IconName;
  /**
   * Shown greyed out and can't be chosen, such as Refill before anything is logged. Say why
   * in `description`, so the participant knows what to do instead.
   */
  disabled?: boolean;
  onPress: () => void;
};

/**
 * A short list of things to do, sliding up from the bottom of the screen, such as "Add a
 * cost" (Healthcare visit, Medication). This is the usual pattern on phones (an "action
 * sheet"): large rows within reach of a thumb. The prototype opens a list under the button,
 * as websites on a computer do.
 */
export function ActionSheet({
  visible,
  title,
  choices,
  onClose,
}: {
  visible: boolean;
  title: string;
  choices: readonly ActionChoice[];
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <View>
        {choices.map((c, i) => (
          <Pressable
            key={c.label}
            accessibilityRole="button"
            accessibilityLabel={c.label}
            accessibilityHint={c.description}
            aria-disabled={c.disabled}
            disabled={c.disabled}
            onPress={() => {
              // Closed first, so the sheet isn't left over the next screen.
              onClose();
              c.onPress();
            }}
            style={({ pressed }) => [
              styles.row,
              i > 0 && styles.divider,
              pressed && styles.pressed,
              c.disabled && styles.disabled,
            ]}
          >
            {c.icon ? (
              <View style={styles.iconCircle}>
                <Icon name={c.icon} size={20} color={colors.blue500} />
              </View>
            ) : null}
            <View style={styles.text}>
              <Text style={styles.label}>{c.label}</Text>
              {c.description ? (
                <Text variant="muted" style={styles.description}>
                  {c.description}
                </Text>
              ) : null}
            </View>
            {c.disabled ? null : <Icon name="chevron" size={10} color={colors.muted} />}
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingVertical: space[12],
    paddingHorizontal: space[4],
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  pressed: { backgroundColor: colors.selectedTab, borderRadius: radius.input },
  disabled: { opacity: 0.4 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.iconCircle,
  },
  text: { flex: 1, gap: 2 },
  label: { fontFamily: 'Inter-600' },
  description: { fontSize: 12, lineHeight: 16 },
});
