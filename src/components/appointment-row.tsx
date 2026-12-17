import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { appointmentWhen, type AppointmentItem } from '@/domain/appointment';
import { colors, radius, space } from '@/theme/tokens';

import { CATEGORY_ICONS, Icon } from './icon';
import { Text } from './text';

/** Opens the details of an appointment, whether added or from a referral. */
export const openAppointment = (ref: string) =>
  router.push({ pathname: '/appointment/[id]', params: { id: ref } });

/**
 * "Record visit costs": opens the visit form for an appointment, with its date and place filled
 * in. A referral only knows its test, not the type of visit, so it opens the list of visit types
 * first, as the prototype's "Log visit" did.
 */
export function logVisitFor(item: AppointmentItem) {
  const params = { appointment: item.ref, date: item.date, place: item.place ?? '' };
  if (item.category) {
    router.push({
      pathname: '/visit/[category]',
      params: { ...params, category: item.category, type: item.visitType ?? '' },
    });
  } else {
    router.push({ pathname: '/visit', params });
  }
}

/**
 * One appointment in a list: icon, what and where, and when. Pressing it opens its details.
 * `plain` drops the row's own box, for use inside a card (Home's "Next appointment").
 */
export function AppointmentRow({
  item,
  plain = false,
}: {
  item: AppointmentItem;
  plain?: boolean;
}) {
  const when = appointmentWhen(item);
  const where = item.place ? `, ${item.place}` : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}${where}, ${when}`}
      accessibilityHint="Opens the appointment"
      onPress={() => openAppointment(item.ref)}
      style={({ pressed }) => [styles.row, !plain && styles.boxed, pressed && styles.pressed]}
    >
      <View style={styles.iconCircle}>
        <Icon name={item.category ? CATEGORY_ICONS[item.category] : 'calendar'} size={20} />
      </View>
      <View style={styles.text}>
        <Text>{item.title}</Text>
        {item.place ? <Text variant="muted">{item.place}</Text> : null}
        <Text variant="muted">{when}</Text>
      </View>
      <Icon name="chevron" size={10} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  boxed: {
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
});
