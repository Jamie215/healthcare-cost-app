import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { entryAmountParts, type CostEntry } from '@/domain/costs';
import { formatLongDate } from '@/domain/dates';
import { colors, radius, space } from '@/theme/tokens';

import { CATEGORY_ICONS, Icon } from './icon';
import { Text } from './text';

/**
 * One entry in "Recent Costs" and the Costs tab: icon, name, date and amount. Pressing it
 * opens the entry's details.
 */
export function CostRow({ entry }: { entry: CostEntry }) {
  const name = entry.title;
  const date = formatLongDate(entry.date);
  const amount = entryAmountParts(entry);
  const open = () =>
    router.push(
      entry.kind === 'medication'
        ? { pathname: '/entry/medication/[id]', params: { id: entry.id } }
        : { pathname: '/entry/visit/[id]', params: { id: entry.id } },
    );
  return (
    // Read as one sentence by screen readers, instead of three separate pieces.
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${date}, ${amount.spoken}`}
      accessibilityHint="Opens the details"
      onPress={open}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.iconCircle}>
        {/* Medications use the pharmacy's pill icon. */}
        <Icon
          name={entry.kind === 'medication' ? 'pharmacy' : CATEGORY_ICONS[entry.kind]}
          size={20}
        />
      </View>
      <View style={styles.text}>
        <Text>{name}</Text>
        <Text variant="muted">{date}</Text>
      </View>
      <View style={styles.amount}>
        <Text>{amount.amount}</Text>
        {amount.note ? <Text variant="muted">{amount.note}</Text> : null}
      </View>
      <Icon name="chevron" size={10} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    padding: space[12],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  pressed: { opacity: 0.85 },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.iconCircle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  amount: { alignItems: 'flex-end', gap: 2 },
});
