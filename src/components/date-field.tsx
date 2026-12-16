import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDateTyping, isoToTyped, typedToIso } from '@/domain/dates';
import { localToday } from '@/domain/visit';
import { colors, radius, space } from '@/theme/tokens';

import { TextField, type TextFieldProps } from './fields';
import { Icon } from './icon';
import { Sheet } from './sheet';
import { Text } from './text';

export type DateFieldProps = Omit<
  TextFieldProps,
  'value' | 'onChangeText' | 'keyboardType' | 'maxLength' | 'trailing'
> & {
  /** As typed: MM/DD/YYYY, or part of it. */
  value: string;
  onChange: (value: string) => void;
  /** The last day that can be picked, as YYYY-MM-DD, such as today for a visit date. */
  max?: string;
  /** The first day that can be picked, as YYYY-MM-DD, such as today for an appointment. */
  min?: string;
};

/**
 * A date, as in the prototype: typed as MM/DD/YYYY, or picked from a calendar with the button at
 * the end of the box. Typing uses the number keypad and the slashes are added for you.
 */
export function DateField({ value, onChange, max, min, label, ...props }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TextField
        {...props}
        label={label}
        value={value}
        onChangeText={(text) => onChange(formatDateTyping(text))}
        placeholder={props.placeholder ?? 'mm/dd/yyyy'}
        keyboardType="number-pad"
        maxLength={10}
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Choose ${label.toLowerCase()}`}
            hitSlop={8}
            onPress={() => setOpen(true)}
            style={({ pressed }) => [styles.calendarButton, pressed && styles.pressed]}
          >
            <Icon name="calendar" size={18} color={colors.text} />
          </Pressable>
        }
      />
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        {open ? (
          <Calendar
            selected={typedToIso(value)}
            max={max}
            min={min}
            onPick={(iso) => {
              onChange(isoToTyped(iso));
              setOpen(false);
            }}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </Sheet>
    </>
  );
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const monthTitle = new Intl.DateTimeFormat('en-CA', { month: 'long', year: 'numeric' });
const dayName = new Intl.DateTimeFormat('en-CA', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
const pad = (n: number) => String(n).padStart(2, '0');

/** A month of days to pick from, as in the prototype: arrows, the days, Today and Close. */
export function Calendar({
  selected,
  max,
  min,
  onPick,
  onClose,
}: {
  /** The chosen day as YYYY-MM-DD, or null. */
  selected: string | null;
  max?: string;
  min?: string;
  onPick: (iso: string) => void;
  onClose: () => void;
}) {
  const today = localToday();
  // The month shown, as its year and month (0-11). Starts at the chosen day, or today.
  const [shown, setShown] = useState(() => {
    const [y, m] = (selected ?? today).split('-').map(Number);
    return { year: y!, month: m! - 1 };
  });
  const first = new Date(shown.year, shown.month, 1);
  const daysInMonth = new Date(shown.year, shown.month + 1, 0).getDate();
  const isoOf = (day: number) => `${shown.year}-${pad(shown.month + 1)}-${pad(day)}`;
  // Days outside the range allowed can't be picked.
  const outside = (iso: string) =>
    (max !== undefined && iso > max) || (min !== undefined && iso < min);
  const move = (by: number) => {
    const d = new Date(shown.year, shown.month + by, 1);
    setShown({ year: d.getFullYear(), month: d.getMonth() });
  };
  // Nothing to pick in a month that starts after the last day allowed.
  const next = new Date(shown.year, shown.month + 1, 1);
  const nextDisabled =
    max !== undefined && `${next.getFullYear()}-${pad(next.getMonth() + 1)}-01` > max;
  // Nor in a month that ends before the first day allowed.
  const previousDisabled = min !== undefined && isoOf(1).slice(0, 7) <= min.slice(0, 7);

  return (
    <View style={styles.calendar}>
      <View style={styles.calendarHeader}>
        <MonthButton
          label="Previous month"
          glyph="‹"
          onPress={() => move(-1)}
          disabled={previousDisabled}
        />
        <Text variant="button" accessibilityLiveRegion="polite">
          {monthTitle.format(first)}
        </Text>
        <MonthButton label="Next month" glyph="›" onPress={() => move(1)} disabled={nextDisabled} />
      </View>
      <View style={styles.grid}>
        {WEEKDAYS.map((d) => (
          <View key={d} style={styles.cell} importantForAccessibility="no-hide-descendants">
            <Text variant="muted" style={styles.weekday}>
              {d}
            </Text>
          </View>
        ))}
        {Array.from({ length: first.getDay() }, (_, i) => (
          <View key={`blank-${i}`} style={styles.cell} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const iso = isoOf(day);
          const chosen = iso === selected;
          const disabled = outside(iso);
          return (
            <View key={iso} style={styles.cell}>
              <Pressable
                role="button"
                aria-label={dayName.format(new Date(shown.year, shown.month, day))}
                aria-selected={chosen}
                aria-disabled={disabled}
                disabled={disabled}
                onPress={() => onPick(iso)}
                style={({ pressed }) => [
                  styles.day,
                  iso === today && styles.today,
                  chosen && styles.chosen,
                  pressed && !chosen && styles.pressed,
                  disabled && styles.disabled,
                ]}
              >
                <Text style={chosen ? styles.chosenText : undefined}>{day}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={styles.footer}>
        <FooterButton
          label="Today"
          accessibilityLabel="Choose today"
          onPress={() => onPick(today)}
          disabled={outside(today)}
        />
        <FooterButton label="Close" accessibilityLabel="Close calendar" onPress={onClose} />
      </View>
    </View>
  );
}

function MonthButton({
  label,
  glyph,
  onPress,
  disabled,
}: {
  label: string;
  glyph: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.monthButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.glyph}>{glyph}</Text>
    </Pressable>
  );
}

function FooterButton({
  label,
  accessibilityLabel,
  onPress,
  disabled,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.footerButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text variant="button" style={styles.link}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  calendarButton: { minHeight: 36, minWidth: 30, alignItems: 'center', justifyContent: 'center' },
  calendar: { gap: space[8] },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.button,
  },
  glyph: { fontSize: 24, lineHeight: 28, color: colors.blue500 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // Seven columns. 14.28% rather than 100/7, which rounds up and pushes Saturday to a new row.
  cell: { width: '14.28%', alignItems: 'center', paddingVertical: 1 },
  weekday: { fontSize: 12, paddingVertical: 6 },
  day: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.button,
  },
  today: { borderWidth: 1, borderColor: colors.blue300 },
  chosen: { backgroundColor: colors.blue500, borderColor: colors.blue500 },
  chosenText: { color: colors.surface },
  disabled: { opacity: 0.3 },
  pressed: { backgroundColor: colors.selectedTab },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: space[4],
  },
  footerButton: {
    minHeight: 44,
    paddingHorizontal: space[12],
    justifyContent: 'center',
    borderRadius: radius.button,
  },
  link: { color: colors.blue500 },
});
