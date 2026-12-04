import { StyleSheet, View } from 'react-native';

import type { VisitCategory } from '@/data/visit-types';
import { formatCents, visitTotalCents } from '@/domain/costs';
import { formatLongDate } from '@/domain/dates';
import type { Visit } from '@/domain/visit';
import { colors, radius, space } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { Text } from './text';

/** The same icon per visit category as the prototype's visit-type list. */
const CATEGORY_ICONS: Record<VisitCategory, IconName> = {
  hospital: 'hospital',
  primary: 'primary',
  specialist: 'specialist',
  rehab: 'rehab',
  clinic: 'clinic',
  pharmacy: 'pharmacy',
  other: 'other',
};

/** One entry in "Recent Costs": icon, name, date and amount. */
export function CostRow({ visit }: { visit: Visit }) {
  const name = visit.hospitalName ?? visit.visitType;
  const date = formatLongDate(visit.date);
  const amount = formatCents(visitTotalCents(visit));
  return (
    // Read as one sentence by screen readers, instead of three separate pieces.
    <View style={styles.row} accessible accessibilityLabel={`${name}, ${date}, ${amount}`}>
      <View style={styles.iconCircle}>
        <Icon name={CATEGORY_ICONS[visit.category]} size={20} />
      </View>
      <View style={styles.text}>
        <Text>{name}</Text>
        <Text variant="muted">{date}</Text>
      </View>
      <Text>{amount}</Text>
    </View>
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
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.iconCircle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
});
