import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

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
  /** Where the card's information comes from, in small text under the buttons. */
  credit?: ReactNode;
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
  credit,
}: NotificationCardProps) {
  return (
    <View style={[styles.card, styles.notice]}>
      <Text accessibilityRole="header" style={styles.noticeTitle}>
        {title}
      </Text>
      <Text style={styles.noticeDescription}>{description}</Text>
      {secondary ? (
        // Two answers: two buttons of the same size side by side, the main answer filled. Both
        // are full-size buttons, easier to see and tap than the text link this replaced.
        <View style={styles.twoActions}>
          <View style={styles.half}>
            <Button label={actionLabel} onPress={onPress} />
          </View>
          <View style={styles.half}>
            <Button
              label={secondary.label}
              onPress={secondary.onPress}
              variant="secondary"
              disabled={secondary.disabled}
            />
          </View>
        </View>
      ) : (
        <Button
          label={actionLabel}
          onPress={onPress}
          variant="secondary"
          size="compact"
          icon="chevron"
          iconPosition="end"
        />
      )}
      {credit ? (
        <Text variant="muted" style={styles.credit}>
          {credit}
        </Text>
      ) : null}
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
  noticeTitle: { fontFamily: 'Inter-600', lineHeight: 22, marginBottom: space[12] },
  noticeDescription: { lineHeight: 22, marginBottom: space[20] },
  twoActions: { flexDirection: 'row', gap: space[12] },
  // Equal halves; a long label wraps inside its button rather than squeezing the other.
  half: { flex: 1 },
  credit: { fontSize: 14, lineHeight: 20, marginTop: space[16] },
});
