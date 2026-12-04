import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, radius, space } from '@/theme/tokens';

import { Button } from './button';
import { Checkbox, Question, type QuestionStyle } from './fields';
import { Icon } from './icon';
import { Sheet } from './sheet';
import { Text } from './text';

export type SelectFieldProps<T extends string> = QuestionStyle & {
  label: string;
  options: readonly T[];
  value: T | undefined;
  onChange: (value: T) => void;
  /** Shown until an option is chosen, such as "Select a test/procedure". */
  placeholder?: string;
  error?: string;
  /** Reaches the box, so a form can move to it when it is unanswered. */
  ref?: Ref<ComponentRef<typeof Pressable>>;
};

/**
 * A dropdown, as the prototype uses for longer lists (tests and procedures, types of cost,
 * expense types). The box shows the answer; tapping it opens the options in a sheet from the
 * bottom of the screen. Nothing is chosen at first.
 */
export function SelectField<T extends string>({
  options,
  value,
  onChange,
  placeholder = 'Select an option',
  ref,
  ...question
}: SelectFieldProps<T>) {
  const [open, setOpen] = useState(false);
  return (
    <Question {...question}>
      <Pressable
        ref={ref}
        role="button"
        aria-label={question.label}
        aria-expanded={open}
        aria-haspopup="dialog"
        // Read out after the name, such as "Tests/procedure done, button, X-ray".
        accessibilityValue={{ text: value ?? 'Not selected' }}
        onPress={() => setOpen(true)}
        style={[styles.box, question.error ? styles.boxError : null]}
      >
        <Text style={styles.value} variant={value ? 'body' : 'muted'} numberOfLines={1}>
          {value ?? placeholder}
        </Text>
        {/* The chevron, turned to point down. */}
        <View style={styles.arrow}>
          <Icon name="chevron" size={10} color={colors.muted} />
        </View>
      </Pressable>
      <Sheet visible={open} title={question.label} onClose={() => setOpen(false)}>
        <ScrollView role="radiogroup" aria-label={question.label}>
          {options.map((o, i) => {
            const selected = o === value;
            return (
              <Pressable
                key={o}
                role="radio"
                aria-checked={selected}
                onPress={() => {
                  onChange(o);
                  setOpen(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  i > 0 && styles.divider,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.value} variant={selected ? 'button' : 'body'}>
                  {o}
                </Text>
                {selected ? <Tick /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
    </Question>
  );
}

/**
 * A dropdown where more than one option can be ticked, such as the prototype's medication
 * "Type of cost (select all that apply)". The box lists what is ticked; "Done" closes the list.
 */
export function MultiSelectField<T extends string>({
  options,
  value,
  onChange,
  placeholder = 'Select all that apply',
  ref,
  ...question
}: QuestionStyle & {
  label: string;
  options: readonly T[];
  value: readonly T[];
  onChange: (value: T[]) => void;
  placeholder?: string;
  error?: string;
  ref?: Ref<ComponentRef<typeof Pressable>>;
}) {
  const [open, setOpen] = useState(false);
  // Kept in the options' own order, whatever order they were ticked in.
  const chosen = options.filter((o) => value.includes(o));
  return (
    <Question {...question}>
      <Pressable
        ref={ref}
        role="button"
        aria-label={`${question.label} (select all that apply)`}
        aria-expanded={open}
        aria-haspopup="dialog"
        accessibilityValue={{ text: chosen.length ? chosen.join(', ') : 'None selected' }}
        onPress={() => setOpen(true)}
        style={[styles.box, question.error ? styles.boxError : null]}
      >
        <Text style={styles.value} variant={chosen.length ? 'body' : 'muted'} numberOfLines={1}>
          {chosen.length ? chosen.join(', ') : placeholder}
        </Text>
        <View style={styles.arrow}>
          <Icon name="chevron" size={10} color={colors.muted} />
        </View>
      </Pressable>
      <Sheet
        visible={open}
        title={`${question.label} (select all that apply)`}
        onClose={() => setOpen(false)}
      >
        <View>
          {options.map((o, i) => (
            <View key={o} style={[styles.checkOption, i > 0 && styles.divider]}>
              <Checkbox
                label={o}
                value={value.includes(o)}
                onChange={(on) =>
                  onChange(options.filter((x) => (x === o ? on : value.includes(x))))
                }
              />
            </View>
          ))}
        </View>
        <Button label="Done" onPress={() => setOpen(false)} />
      </Sheet>
    </Question>
  );
}

function Tick() {
  return (
    <Svg width={16} height={16} viewBox="0 0 12 12" accessible={false}>
      <Path
        d="M2 6.5l2.5 2.5L10 3.5"
        stroke={colors.blue500}
        strokeWidth={1.6}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
    paddingHorizontal: space[16],
  },
  boxError: { borderColor: colors.error },
  value: { flex: 1 },
  arrow: { transform: [{ rotate: '90deg' }] },
  option: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingHorizontal: space[4],
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  checkOption: { paddingHorizontal: space[4], minHeight: 48, justifyContent: 'center' },
  pressed: { backgroundColor: colors.selectedTab },
});
