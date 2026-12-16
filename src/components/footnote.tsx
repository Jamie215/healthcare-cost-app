import { StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme/tokens';

import { Text } from './text';

/**
 * A note at the bottom of a card that explains a mark such as "*" on a total. A thin line
 * above it and dark text keep it apart from the card's grey secondary text, such as a date.
 */
export function Footnote({ children }: { children: string }) {
  return (
    <View style={styles.footnote}>
      <Text style={styles.text}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footnote: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: space[12],
  },
  text: { fontSize: 12, lineHeight: 16, color: colors.text },
});
