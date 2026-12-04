import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm, useWatch, type FieldPath } from 'react-hook-form';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { useVisits } from '@/api/visits';
import {
  COST_COVERAGE,
  EMPLOYMENT_QUESTION_CATEGORIES,
  EXPENSE_TYPES,
  REFERRAL_CATEGORIES,
  TESTS_AND_PROCEDURES,
  VISIT_CATEGORIES,
  type VisitCategory,
} from '@/data/visit-types';
import { emptyVisitForm, toNewVisit, visitFormSchema, type VisitFormValues } from '@/domain/visit';
import { colors, space } from '@/theme/tokens';

import { Button } from './button';
import {
  FormChoice,
  FormDecimalField,
  FormMoneyField,
  FormTextField,
  FormYesNo,
} from './form-fields';
import { HospitalField } from './hospital-field';
import { CATEGORY_ICONS, Icon } from './icon';
import { Screen } from './screen';
import { Text } from './text';

/** Questions on the first page. "Next" checks only these before turning the page. */
const DETAILS: FieldPath<VisitFormValues>[] = [
  'visitType',
  'date',
  'hospitalName',
  'costCoverage',
  'referred',
  'referredFor',
  'appointmentDate',
  'timeOffWork',
  'timeOffWorkHours',
];

/**
 * The healthcare-visit form, in two pages as in the prototype: the visit's details, then
 * its expenses. Answers are kept when going back and forth between the pages.
 */
export function VisitForm({
  category,
  visitType,
  onSaved = () => router.replace('/visit/saved'),
}: {
  category: VisitCategory;
  /** The type picked from the list, such as "Emergency Care". */
  visitType?: string;
  onSaved?: () => void;
}) {
  const { addVisit } = useVisits();
  const [page, setPage] = useState<'details' | 'expenses'>('details');
  const [saveError, setSaveError] = useState<string | null>(null);
  const { control, handleSubmit, formState, trigger } = useForm<VisitFormValues>({
    resolver: zodResolver(visitFormSchema),
    defaultValues: emptyVisitForm(category, visitType),
  });
  const expenses = useFieldArray({ control, name: 'expenses' });
  const [type, timeOffWork, referred, hadExpenses] = useWatch({
    control,
    name: ['visitType', 'timeOffWork', 'referred', 'hadExpenses'],
  });

  // On page 2, Android's back button returns to page 1 instead of leaving the form.
  useEffect(() => {
    if (page !== 'expenses') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setPage('details');
      return true;
    });
    return () => sub.remove();
  }, [page]);

  const next = async () => {
    if (await trigger(DETAILS, { shouldFocus: true })) setPage('expenses');
  };

  const save = handleSubmit(async (values) => {
    try {
      setSaveError(null);
      await addVisit(toNewVisit(values));
      onSaved();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save the visit');
    }
  });

  const types: readonly string[] = VISIT_CATEGORIES[category].types;
  const askEmployment = EMPLOYMENT_QUESTION_CATEGORIES.includes(category);
  const askReferral = REFERRAL_CATEGORIES.includes(category);
  // Questions are numbered in the order they appear, and the numbers carry on to page 2.
  // Worked out here, in order, rather than while drawing each question.
  let n = 0;
  const num = {
    date: ++n,
    hospital: category === 'hospital' ? ++n : 0,
    coverage: ++n,
    referral: askReferral ? ++n : 0,
    employment: askEmployment ? ++n : 0,
    expenses: ++n,
  };

  const details = (
    <>
      {type ? null : (
        // Only when the screen was opened without a valid type.
        <FormChoice control={control} name="visitType" label="Type of visit" options={types} />
      )}

      {/* TODO: replace with the shared calendar picker from the prototype. */}
      <FormTextField
        control={control}
        name="date"
        label="Date of visit"
        number={num.date}
        placeholder="YYYY-MM-DD"
      />

      {category === 'hospital' ? (
        // HospitalField has its own suggestion list, so it uses Controller directly.
        <Controller
          control={control}
          name="hospitalName"
          render={({ field, fieldState }) => (
            <HospitalField
              number={num.hospital}
              value={field.value ?? ''}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      ) : null}

      <FormChoice
        control={control}
        name="costCoverage"
        label="Who paid for this visit?"
        number={num.coverage}
        options={COST_COVERAGE}
      />

      {askReferral ? (
        <>
          <FormYesNo
            control={control}
            name="referred"
            label="Were you referred for a test/procedure?"
            number={num.referral}
          />
          {referred === 'yes' ? (
            <FollowUps>
              <FormChoice
                control={control}
                name="referredFor"
                label="Test/procedure referred for"
                number={`${num.referral}a`}
                options={TESTS_AND_PROCEDURES}
              />
              <FormTextField
                control={control}
                name="appointmentDate"
                label="Date of appointment"
                number={`${num.referral}b`}
                placeholder="YYYY-MM-DD"
              />
            </FollowUps>
          ) : null}
        </>
      ) : null}

      {askEmployment ? (
        <>
          <FormYesNo
            control={control}
            name="timeOffWork"
            label="Did you take any time off paid employment for this visit?"
            number={num.employment}
          />
          {timeOffWork === 'yes' ? (
            <FollowUps>
              <FormDecimalField
                control={control}
                name="timeOffWorkHours"
                label="Number of hours off paid employment"
                number={`${num.employment}a`}
                placeholder="0"
                suffix="hour(s)"
              />
            </FollowUps>
          ) : null}
        </>
      ) : null}
    </>
  );

  const expensesPage = (
    <>
      <Text style={styles.section} accessibilityRole="header">
        Expenses
      </Text>
      <FormYesNo
        control={control}
        name="hadExpenses"
        label="Did you incur any other expenses related to this visit?"
        description="This includes gasoline, walking aids, meals, accommodation, parking, etc"
        number={num.expenses}
      />
      {hadExpenses === 'yes' ? (
        <FollowUps>
          <View style={styles.expenseList}>
            {expenses.fields.map((row, i) => (
              <View key={row.id} style={styles.expenseRow}>
                <View style={styles.expenseTitle}>
                  <Text variant="button">Expense {i + 1}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove expense ${i + 1}`}
                    hitSlop={12}
                    onPress={() => expenses.remove(i)}
                    style={({ pressed }) => pressed && styles.pressed}
                  >
                    <Icon name="delete" size={18} color={colors.muted} />
                  </Pressable>
                </View>
                <FormChoice
                  control={control}
                  name={`expenses.${i}.type`}
                  label={`Expense ${i + 1} type`}
                  options={EXPENSE_TYPES}
                />
                <FormMoneyField
                  control={control}
                  name={`expenses.${i}.amount`}
                  label={`Expense ${i + 1} cost`}
                />
              </View>
            ))}
            <Button
              label="Add expense"
              icon="add"
              variant="secondary"
              onPress={() => expenses.append({ type: '', amount: '' })}
            />
            {/* About the list as a whole: "Add at least one expense". */}
            {formState.errors.expenses?.message ? (
              <Text variant="error" accessibilityRole="alert">
                {formState.errors.expenses.message}
              </Text>
            ) : null}
          </View>
        </FollowUps>
      ) : null}
      {/* TODO: the prototype's Assistance questions (help from a relative or friend, hours). */}
      {saveError ? <Text variant="error">{saveError}</Text> : null}
    </>
  );

  return (
    <Screen
      header={{ title: 'Healthcare visit details', leading: 'close' }}
      page={page}
      footer={
        page === 'details' ? (
          <Button label="Next" onPress={next} />
        ) : (
          <View style={styles.footer}>
            <Button label="Save visit" onPress={save} disabled={formState.isSubmitting} />
            <Button label="Go back" variant="secondary" onPress={() => setPage('details')} />
          </View>
        )
      }
    >
      <VisitTypeSummary category={category} visitType={type} />
      {page === 'details' ? details : expensesPage}
    </Screen>
  );
}

/** "Type of visit" with the chosen type, and a way back to the list to change it. */
function VisitTypeSummary({
  category,
  visitType,
}: {
  category: VisitCategory;
  visitType: string | undefined;
}) {
  return (
    <View style={styles.summary}>
      <Text>Type of visit</Text>
      <View style={styles.summaryRow}>
        <Icon name={CATEGORY_ICONS[category]} size={16} color={colors.text} />
        <Text variant="button" style={styles.summaryType}>
          {visitType || VISIT_CATEGORIES[category].label}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change type of visit"
          hitSlop={12}
          // Back to the list, which is the screen before this one.
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/visit'))}
          style={({ pressed }) => [styles.change, pressed && styles.pressed]}
        >
          <Icon name="edit" size={12} />
          <Text variant="button" style={styles.changeText}>
            Change
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Questions that appear after a Yes: indented, with a blue line beside them. */
function FollowUps({ children }: { children: ReactNode }) {
  return <View style={styles.followUps}>{children}</View>;
}

const styles = StyleSheet.create({
  footer: { width: '100%', gap: space[12] },
  summary: {
    gap: space[16],
    paddingBottom: space[24],
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: space[16] },
  summaryType: { flex: 1 },
  change: { flexDirection: 'row', alignItems: 'center', gap: space[8], minHeight: 44 },
  changeText: { color: colors.blue500 },
  pressed: { opacity: 0.6 },
  section: { fontFamily: 'Inter-600', fontSize: 16, lineHeight: 20 },
  followUps: {
    gap: space[24],
    paddingLeft: 14,
    borderLeftWidth: 2,
    borderLeftColor: colors.blue300,
  },
  expenseList: { gap: space[12] },
  expenseRow: {
    gap: space[12],
    paddingBottom: space[16],
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  expenseTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
