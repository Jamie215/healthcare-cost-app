import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { Text } from './text';

/**
 * Icons are cut tight to their shape, so the plus and chevron need smaller sizes than
 * the others to look like the prototype's.
 */
const ICON_SIZES: Partial<Record<IconName, number>> = { add: 12, chevron: 14, camera: 17 };

type Props = {
  label: string;
  onPress: () => void;
  /** Primary is filled blue; secondary is white with a blue outline. */
  variant?: 'primary' | 'secondary';
  /**
   * Regular buttons fill the width of a form footer. Compact ones fit their label, as on the
   * prototype's Home cards ("Start questionnaire >").
   */
  size?: 'regular' | 'compact';
  /** An icon before the label (like "+") or after it (like ">"). */
  icon?: IconName;
  iconPosition?: 'start' | 'end';
  disabled?: boolean;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'regular',
  icon,
  iconPosition = 'start',
  disabled,
}: Props) {
  const primary = variant === 'primary';
  const compact = size === 'compact';
  const color = primary ? colors.surface : colors.blue500;
  const iconElement = icon ? (
    <Icon name={icon} size={ICON_SIZES[icon] ?? 20} color={color} />
  ) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      // Compact buttons are drawn 40 points tall, as in the prototype. The extra touch area
      // keeps them at the 44-point minimum that Apple and Android recommend for fingers.
      hitSlop={compact ? 2 : undefined}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        compact && icon && iconPosition === 'end' && styles.endIconGap,
        primary ? styles.primary : styles.secondary,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {iconPosition === 'start' ? iconElement : null}
      <Text variant="button" style={[styles.label, { color }]}>
        {label}
      </Text>
      {iconPosition === 'end' ? iconElement : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.blue500,
  },
  // Vertical padding gives a label that wraps onto two lines room above and below.
  regular: { minHeight: 44, paddingVertical: space[8], paddingHorizontal: space[16] },
  compact: {
    alignSelf: 'flex-start',
    minHeight: 40,
    paddingVertical: space[8],
    paddingHorizontal: space[16],
  },
  // The prototype leaves a wider gap before a trailing chevron.
  endIconGap: { gap: space[24] },
  // A label too long for its button wraps, centred, rather than spilling out of it.
  label: { flexShrink: 1, textAlign: 'center' },
  primary: { backgroundColor: colors.blue500 },
  secondary: { backgroundColor: colors.surface },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
});
