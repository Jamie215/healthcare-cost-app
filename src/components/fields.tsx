import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
} from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { Text } from './text';

// The wrapper shows focus, so drop the browser's own focus outline on web. CSS needs
// outline-style: none here (outlineWidth: 0 alone leaves it), but React Native's types only
// list the native values (solid, dotted, dashed), hence the cast.
const webNoOutline = Platform.select({ web: { outlineStyle: 'none' } as unknown as TextStyle });

/** How a question is shown on a form: its number, a note under it, and whether it's optional. */
export type QuestionStyle = {
  /**
   * Shown before the label ("1. Date of visit"), as on the prototype's forms. Follow-up
   * questions carry a letter: "3a".
   */
  number?: number | string;
  /** A line of explanation under the label. */
  description?: string;
  /** Every question is required unless it says so; required ones get a red asterisk. */
  optional?: boolean;
};

export function Question({
  label,
  number,
  description,
  optional,
  error,
  hint,
  children,
}: QuestionStyle & {
  label: string;
  error?: string;
  /** A gentle note that does not block saving, such as "please check this amount". */
  hint?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.question}>
      <View style={styles.heading}>
        <Text variant="label">
          {number !== undefined ? `${number}. ` : ''}
          {label}
          {optional ? ' (optional)' : null}
          {/* Screen readers skip the asterisk: a missing answer is announced as an error. */}
          {optional ? null : (
            <Text style={styles.required} aria-hidden>
              {' *'}
            </Text>
          )}
        </Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      {children}
      {error ? (
        <Text variant="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="muted" accessibilityLiveRegion="polite">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export type TextFieldProps = TextInputProps &
  QuestionStyle & {
    label: string;
    error?: string;
    hint?: string;
    /** Shown before the text, such as "$". */
    prefix?: string;
    /** Shown after the text, such as "CAD". */
    suffix?: string;
    /** Reaches the text box, so a form can focus it (React 19 passes `ref` as a normal prop). */
    ref?: Ref<ComponentRef<typeof TextInput>>;
  };

export function TextField({
  label,
  number,
  description,
  optional,
  error,
  hint,
  prefix,
  suffix,
  onFocus,
  onBlur,
  ref,
  ...input
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <Question {...{ label, number, description, optional, error, hint }}>
      <View
        style={[styles.input, focused && styles.inputFocused, error ? styles.inputError : null]}
      >
        {prefix ? <Text variant="muted">{prefix}</Text> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          style={[styles.textInput, webNoOutline]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...input}
        />
        {suffix ? <Text variant="muted">{suffix}</Text> : null}
      </View>
    </Question>
  );
}

type ChoiceProps<T extends string> = QuestionStyle & {
  label: string;
  options: readonly T[];
  value: T | undefined;
  onChange: (value: T) => void;
  error?: string;
  getLabel?: (option: T) => string;
};

/** Single-choice list, for short option lists. */
export function Choice<T extends string>({
  options,
  value,
  onChange,
  getLabel = (o) => o,
  ...question
}: ChoiceProps<T>) {
  return (
    <Question {...question}>
      <View style={styles.choices} role="radiogroup" aria-label={question.label}>
        {options.map((o) => {
          const selected = o === value;
          return (
            <Pressable
              key={o}
              role="radio"
              // aria-checked is what screen readers announce for a chosen radio button,
              // in the browser too (accessibilityState.selected is not passed on there).
              aria-checked={selected}
              onPress={() => onChange(o)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={selected ? styles.chipTextSelected : undefined}>{getLabel(o)}</Text>
            </Pressable>
          );
        })}
      </View>
    </Question>
  );
}

type YesNoAnswer = 'yes' | 'no';

/**
 * Yes/No as two halves side by side, as in the prototype. Neither is chosen at first:
 * the participant has to answer.
 */
export function YesNo({
  value,
  onChange,
  ...question
}: QuestionStyle & {
  label: string;
  value: YesNoAnswer | undefined;
  onChange: (value: YesNoAnswer) => void;
  error?: string;
}) {
  return (
    <Question {...question}>
      <View style={styles.segments} role="radiogroup" aria-label={question.label}>
        {(['yes', 'no'] as const).map((o) => {
          const selected = o === value;
          return (
            <Pressable
              key={o}
              role="radio"
              aria-checked={selected}
              onPress={() => onChange(o)}
              style={[styles.segment, selected && styles.chipSelected]}
            >
              <Text variant="button" style={selected ? styles.chipTextSelected : undefined}>
                {o === 'yes' ? 'Yes' : 'No'}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Question>
  );
}

const styles = StyleSheet.create({
  question: { gap: space[12] },
  heading: { gap: space[8] },
  required: { color: colors.error },
  description: { fontSize: 12, lineHeight: 16 },
  input: {
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
    paddingHorizontal: space[16],
    gap: space[4],
  },
  // Active border from the prototype's Input component (#005586).
  inputFocused: { borderColor: colors.blue500 },
  inputError: { borderColor: colors.error },
  textInput: {
    flex: 1,
    minHeight: 41,
    fontFamily: 'Inter-400',
    fontSize: 14,
    color: colors.text,
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: space[16],
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  // The prototype fills a chosen answer with its lighter blue.
  chipSelected: { borderColor: colors.blue300, backgroundColor: colors.blue300 },
  segments: { flexDirection: 'row' },
  segment: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipTextSelected: { color: colors.surface },
});
