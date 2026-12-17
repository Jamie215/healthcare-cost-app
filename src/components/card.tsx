import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { Button } from './button';
import { Text } from './text';

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** White box with a light border, the prototype's basic container. */
export function Card({ children, style, accessibilityLabel }: CardProps) {
  return (
    <View style={[styles.card, style]} accessibilityLabel={accessibilityLabel}>
      {children}
    </View>
  );
}

type NotificationCardProps = {
  title: string;
  description: string;
  actionLabel: string;
  onPress: () => void;
  /** A second, quieter answer, such as "It didn't happen" beside "Record visit costs". */
  secondary?: { label: string; onPress: () => void; disabled?: boolean };
};

/**
 * A reminder on Home with one action, like "Complete your intake questions" with
 * "Start questionnaire >". Measurements follow prototype/questionnaires.js.
 */
export function NotificationCard({
  title,
  description,
  actionLabel,
  onPress,
  secondary,
}: NotificationCardProps) {
  return (
    <View style={[styles.card, styles.notice]}>
      <Text accessibilityRole="header" style={styles.noticeTitle}>
        {title}
      </Text>
      <Text style={styles.noticeDescription}>{description}</Text>
      <View style={styles.noticeActions}>
        <Button
          label={actionLabel}
          onPress={onPress}
          variant="secondary"
          size="compact"
          icon="chevron"
          iconPosition="end"
        />
        {secondary ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: secondary.disabled }}
            disabled={secondary.disabled}
            hitSlop={8}
            onPress={secondary.onPress}
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryText}>{secondary.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: space[24],
  },
  notice: { borderRadius: radius.noticeCard },
  noticeTitle: { fontFamily: 'Inter-600', lineHeight: 20, marginBottom: space[12] },
  noticeDescription: { lineHeight: 17, marginBottom: space[20] },
  noticeActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[16],
  },
  secondary: { minHeight: 44, justifyContent: 'center' },
  secondaryText: { color: colors.blue500, textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
});
