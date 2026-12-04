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

import Svg, { Path } from 'react-native-svg';

import { colors, radius, space } from '@/theme/tokens';

import { Text } from './text';

// The wrapper shows focus, so drop the browser's own focus outline on web. CSS needs
// outline-style: none here (outlineWidth: 0 alone leaves it), but React Native's types only
// list the native values (solid, dotted, dashed), hence the cast.
export const webNoOutline = Platform.select({
  web: { outlineStyle: 'none' } as unknown as TextStyle,
});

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
  /**
   * Hides the label on screen, for boxes laid out in a row under one question (an expense's
   * type and cost). Screen readers still read the label: every box keeps it as its name.
   */
  labelHidden?: boolean;
};

export function Question({
  label,
  number,
  description,
  optional,
  labelHidden,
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
    <View style={[styles.question, labelHidden && styles.inRow]}>
      {labelHidden ? null : (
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
      )}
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
    /** Something to press at the end of the box, such as the date field's calendar button. */
    trailing?: ReactNode;
    /** Reaches the text box, so a form can focus it (React 19 passes `ref` as a normal prop). */
    ref?: Ref<ComponentRef<typeof TextInput>>;
  };

export function TextField({
  label,
  number,
  description,
  optional,
  labelHidden,
  error,
  hint,
  prefix,
  suffix,
  trailing,
  onFocus,
  onBlur,
  ref,
  ...input
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <Question {...{ label, number, description, optional, labelHidden, error, hint }}>
      <View
        style={[
          styles.input,
          focused && styles.inputFocused,
          error ? styles.inputError : null,
          // A question that doesn't apply right now, such as "How many days?" when the
          // medication is taken daily.
          input.editable === false && styles.inputDisabled,
        ]}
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
        {trailing}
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
  /**
   * "wrap" lays options out like words in a line; "halves" puts two options side by side,
   * as the prototype does for Yes/No and Private office/Hospital clinic; "list" stacks
   * round radio buttons, as the questionnaires do for longer answers.
   */
  layout?: 'wrap' | 'halves' | 'list';
};

/** Single-choice question. Nothing is chosen at first: the participant has to answer. */
export function Choice<T extends string>({
  options,
  value,
  onChange,
  getLabel = (o) => o,
  layout = 'wrap',
  ...question
}: ChoiceProps<T>) {
  const halves = layout === 'halves';
  if (layout === 'list') {
    return (
      <Question {...question}>
        <View role="radiogroup" aria-label={question.label}>
          {options.map((o) => {
            const selected = o === value;
            return (
              <Pressable
                key={o}
                role="radio"
                aria-checked={selected}
                onPress={() => onChange(o)}
                style={styles.radioRow}
              >
                <View style={[styles.radio, selected && styles.radioOn]}>
                  {selected ? <View style={styles.radioDot} /> : null}
                </View>
                <Text style={styles.checkLabel}>{getLabel(o)}</Text>
              </Pressable>
            );
          })}
        </View>
      </Question>
    );
  }
  return (
    <Question {...question}>
      <View
        style={halves ? styles.segments : styles.choices}
        role="radiogroup"
        aria-label={question.label}
      >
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
              style={[halves ? styles.segment : styles.chip, selected && styles.chipSelected]}
            >
              <Text
                variant={halves ? 'button' : 'body'}
                style={selected ? styles.chipTextSelected : undefined}
              >
                {getLabel(o)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Question>
  );
}

const YES_NO = ['yes', 'no'] as const;

/** Yes/No as two halves side by side, as in the prototype. */
export function YesNo(
  props: QuestionStyle & {
    label: string;
    value: 'yes' | 'no' | undefined;
    onChange: (value: 'yes' | 'no') => void;
    error?: string;
  },
) {
  return (
    <Choice
      {...props}
      options={YES_NO}
      layout="halves"
      getLabel={(o) => (o === 'yes' ? 'Yes' : 'No')}
    />
  );
}

/**
 * A box to tick, such as "Visit was related to knee replacement". Unticked means No, as in
 * the prototype, so it has no required mark.
 */
export function Checkbox({
  label,
  value,
  onChange,
  accessibleName,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** What a screen reader says instead of `label`, when the label alone would be ambiguous. */
  accessibleName?: string;
}) {
  return (
    <Pressable
      role="checkbox"
      aria-checked={value}
      aria-label={accessibleName}
      onPress={() => onChange(!value)}
      style={styles.checkRow}
    >
      <View style={[styles.checkBox, value && styles.checkBoxOn]}>
        {value ? (
          <Svg width={12} height={12} viewBox="0 0 12 12" accessible={false}>
            <Path
              d="M2 6.5l2.5 2.5L10 3.5"
              stroke={colors.surface}
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        ) : null}
      </View>
      <Text style={styles.checkLabel}>{label}</Text>
    </Pressable>
  );
}

/** Follow-up questions, indented under a blue line, as in the prototype ("3a", "3b"). */
export function FollowUps({ children }: { children: ReactNode }) {
  return <View style={styles.followUps}>{children}</View>;
}

const styles = StyleSheet.create({
  followUps: {
    gap: space[24],
    paddingLeft: 14,
    borderLeftWidth: 2,
    borderLeftColor: colors.blue300,
  },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: space[12], minHeight: 44 },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.blue300 },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.blue300 },
  question: { gap: space[12] },
  inRow: { gap: space[4] },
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
  inputDisabled: { opacity: 0.5 },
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
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: space[8], minHeight: 44 },
  checkBox: {
    width: 18,
    height: 18,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: colors.blue300, borderColor: colors.blue300 },
  checkLabel: { flex: 1 },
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
