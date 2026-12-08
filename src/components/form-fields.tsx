import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from 'react-hook-form';
import { View } from 'react-native';

import { DateField, type DateFieldProps } from './date-field';
import {
  DecimalField,
  MoneyField,
  type DecimalFieldProps,
  type MoneyFieldProps,
} from './decimal-field';
import {
  Checkbox,
  Choice,
  Question,
  TextField,
  YesNo,
  type QuestionStyle,
  type TextFieldProps,
} from './fields';
import { MultiSelectField, SelectField } from './select-field';
import { SuggestionField, type Suggestion } from './suggestion-field';

/**
 * Form-aware versions of the shared fields. Each one connects itself to a React Hook Form
 * form from `control` and `name`, and shows that field's own error, so a question on a
 * form is a few lines:
 *
 *   <FormChoice control={control} name="costCoverage" label="Who paid?" options={COST_COVERAGE} />
 *
 * `name` is checked by TypeScript against the form's fields, and only names whose value
 * fits the component are allowed (a Yes/No field cannot point at a text answer).
 * Validation rules stay in `src/domain/` (Zod); these components only display errors.
 * For a question that needs something unusual, use React Hook Form's `Controller` directly.
 */

type Connection<T extends FieldValues, V> = {
  control: Control<T>;
  name: FieldPathByValue<T, V>;
};

/** Props the form fills in, so callers cannot pass them by mistake. */
type FormManaged = 'value' | 'onChange' | 'onChangeText' | 'onBlur' | 'error';

function useFormField<T extends FieldValues, V>({ control, name }: Connection<T, V>) {
  // Taken apart here, not spread: the React Compiler's lint treats any object holding a `ref`
  // as a ref, and refs must not be read while rendering.
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name });
  return {
    ref,
    // Safe: FieldPathByValue only allows names whose value is a V.
    value: value as V,
    onChange,
    onBlur,
    error: fieldState.error?.message,
  };
}

type Text = string | undefined;

export function FormTextField<T extends FieldValues>({
  control,
  name,
  ...props
}: Connection<T, Text> & Omit<TextFieldProps, FormManaged>) {
  const { ref, value, onChange, onBlur, error } = useFormField<T, Text>({ control, name });
  return (
    <TextField
      {...props}
      // Lets the form focus this field when it is the first unanswered question.
      ref={ref}
      value={value ?? ''}
      onChangeText={onChange}
      onBlur={onBlur}
      error={error}
    />
  );
}

export function FormDecimalField<T extends FieldValues>({
  control,
  name,
  ...props
}: Connection<T, Text> & Omit<DecimalFieldProps, FormManaged>) {
  const { ref, value, onChange, onBlur, error } = useFormField<T, Text>({ control, name });
  return (
    <DecimalField
      {...props}
      ref={ref}
      value={value ?? ''}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
    />
  );
}

export function FormMoneyField<T extends FieldValues>({
  control,
  name,
  ...props
}: Connection<T, Text> & Omit<MoneyFieldProps, FormManaged>) {
  const { ref, value, onChange, onBlur, error } = useFormField<T, Text>({ control, name });
  return (
    <MoneyField
      {...props}
      ref={ref}
      value={value ?? ''}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
    />
  );
}

export function FormChoice<T extends FieldValues, O extends string>({
  control,
  name,
  options,
  ...props
}: Connection<T, Text> &
  QuestionStyle & {
    label: string;
    options: readonly O[];
    getLabel?: (option: O) => string;
    layout?: 'wrap' | 'halves' | 'list';
  }) {
  const { value, onChange, error } = useFormField<T, Text>({ control, name });
  return (
    <Choice
      {...props}
      options={options}
      // An answer that is not one of the options (such as "" for unanswered) shows as none.
      value={options.find((o) => o === value)}
      onChange={onChange}
      error={error}
    />
  );
}

export function FormDateField<T extends FieldValues>({
  control,
  name,
  ...props
}: Connection<T, Text> & Omit<DateFieldProps, FormManaged>) {
  const { ref, value, onChange, onBlur, error } = useFormField<T, Text>({ control, name });
  return (
    <DateField
      {...props}
      ref={ref}
      value={value ?? ''}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
    />
  );
}

/** A dropdown. Use it for longer lists, where buttons would fill the screen. */
export function FormSelect<T extends FieldValues, O extends string>({
  control,
  name,
  options,
  ...props
}: Connection<T, Text> &
  QuestionStyle & { label: string; options: readonly O[]; placeholder?: string }) {
  const { ref, value, onChange, error } = useFormField<T, Text>({ control, name });
  return (
    <SelectField
      {...props}
      ref={ref}
      options={options}
      value={options.find((o) => o === value)}
      onChange={onChange}
      error={error}
    />
  );
}

/** Several options can be ticked; the answer is a list, empty until something is ticked. */
export function FormMultiSelect<T extends FieldValues, O extends string>({
  control,
  name,
  options,
  ...props
}: Connection<T, string[] | undefined> &
  QuestionStyle & { label: string; options: readonly O[]; placeholder?: string }) {
  const { ref, value, onChange, error } = useFormField<T, string[] | undefined>({
    control,
    name,
  });
  return (
    <MultiSelectField
      {...props}
      ref={ref}
      options={options}
      value={options.filter((o) => value?.includes(o))}
      onChange={onChange}
      error={error}
    />
  );
}

export function FormSuggestionField<T extends FieldValues>({
  control,
  name,
  ...props
}: Connection<T, Text> &
  QuestionStyle & {
    label: string;
    suggest: (typed: string) => readonly Suggestion[];
    placeholder?: string;
    noMatchText?: string;
  }) {
  const { ref, value, onChange, onBlur, error } = useFormField<T, Text>({ control, name });
  return (
    <SuggestionField
      {...props}
      ref={ref}
      value={value ?? ''}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
    />
  );
}

type YesNoAnswer = 'yes' | 'no' | undefined;

export function FormYesNo<T extends FieldValues>({
  control,
  name,
  ...props
}: Connection<T, YesNoAnswer> & QuestionStyle & { label: string }) {
  const { value, onChange, error } = useFormField<T, YesNoAnswer>({ control, name });
  return <YesNo {...props} value={value} onChange={onChange} error={error} />;
}

export function FormCheckbox<T extends FieldValues>({
  control,
  name,
  label,
  accessibleName,
  onChange: onToggle,
}: Connection<T, boolean | undefined> & {
  label: string;
  /** What a screen reader says instead of `label`, when the label alone would be ambiguous. */
  accessibleName?: string;
  /** Called after the answer changes, for a question that depends on it. */
  onChange?: (value: boolean) => void;
}) {
  const { value, onChange } = useFormField<T, boolean | undefined>({ control, name });
  return (
    <Checkbox
      label={label}
      accessibleName={accessibleName}
      value={value ?? false}
      onChange={(next) => {
        onChange(next);
        onToggle?.(next);
      }}
    />
  );
}

/**
 * Checkboxes for a question where several answers can be ticked, shown in place rather than in
 * a dropdown, such as the check-in's sources of funding. The answer is a list in the options'
 * order, empty until something is ticked.
 */
export function FormCheckboxGroup<T extends FieldValues, O extends string>({
  control,
  name,
  options,
  ...question
}: Connection<T, string[] | undefined> & QuestionStyle & { label: string; options: readonly O[] }) {
  const { value, onChange, error } = useFormField<T, string[] | undefined>({ control, name });
  const ticked = value ?? [];
  return (
    <Question {...question} error={error}>
      <View role="group" aria-label={question.label}>
        {options.map((o) => (
          <Checkbox
            key={o}
            label={o}
            value={ticked.includes(o)}
            onChange={(on) => onChange(options.filter((x) => (x === o ? on : ticked.includes(x))))}
          />
        ))}
      </View>
    </Question>
  );
}
