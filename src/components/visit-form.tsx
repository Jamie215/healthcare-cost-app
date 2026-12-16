import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useFieldArray, useForm, useWatch, type FieldPath } from 'react-hook-form';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { useVisits } from '@/api/visits';
import { STUDY } from '@/config/study';
import {
  COST_COVERAGE,
  EXPENSE_TYPES,
  KNEE_TEST_CATEGORIES,
  KNEE_VISIT_CATEGORIES,
  SPECIALIST_LOCATIONS,
  TESTS_AND_PROCEDURES,
  VISIT_CATEGORIES,
  VISIT_QUESTIONS,
  type VisitCategory,
  type VisitQuestion,
} from '@/data/visit-types';
import {
  DONT_KNOW_AMOUNT,
  localToday,
  prefilledVisitForm,
  toNewVisit,
  visitFormSchema,
  type Visit,
  type VisitFormValues,
  type VisitPrefill,
} from '@/domain/visit';
import { searchHospitals } from '@/data/search';
import { previousAnswers, withPreviousAnswers, type Suggestion } from '@/domain/suggestions';
import { colors, space } from '@/theme/tokens';

import { Button } from './button';
import { FollowUps, Question } from './fields';
import {
  FormCheckbox,
  FormChoice,
  FormDateField,
  FormDecimalField,
  FormMoneyField,
  FormSelect,
  FormSuggestionField,
  FormTextField,
  FormYesNo,
} from './form-fields';
import { CATEGORY_ICONS, Icon } from './icon';
import { Screen } from './screen';
import { Text } from './text';

/** Answers on the second page: other expenses and assistance. */
const EXPENSES_PAGE: readonly string[] = [
  'hadExpenses',
  'expenses',
  'assisted',
  'assistanceHours',
  'assistanceWorkHours',
];

/**
 * Answers on the first page: every other field, so a new question is checked without being
 * listed here. "Next" checks only these before turning the page.
 */
const DETAILS = Object.keys(visitFormSchema.shape).filter(
  (name) => !EXPENSES_PAGE.includes(name),
) as FieldPath<VisitFormValues>[];

const KNEE_VISIT = `Visit was related to ${STUDY.eventOfInterest}`;

const NO_HOSPITAL_MATCH = 'No suggestions found. You can enter the hospital name manually.';

/**
 * Suggests the 51 Ontario hospitals, with the participant's own earlier answers first.
 * Participants can still type an unlisted place.
 */
export const suggestHospitals =
  (previous: readonly string[]) =>
  (typed: string): Suggestion[] =>
    withPreviousAnswers(
      typed,
      previous,
      searchHospitals(typed).map((h) => ({ value: h.name, detail: `${h.city}, ${h.province}` })),
    );

/**
 * The healthcare-visit form, in two pages as in the prototype: the visit's details, then its
 * expenses and assistance. Which questions appear, and in what order, comes from
 * VISIT_QUESTIONS. Answers are kept when going back and forth between the pages.
 */
export function VisitForm({
  category,
  visitType,
  prefill,
  onSaved = () => router.replace('/visit/saved'),
}: {
  category: VisitCategory;
  /** The type picked from the list, such as "Emergency Care". */
  visitType?: string;
  /** The date and place, when the form opens from an appointment or a place. */
  prefill?: VisitPrefill;
  onSaved?: (visit: Visit) => void;
}) {
  const { visits, addVisit } = useVisits();
  // The participant's earlier answers, suggested first (the list is newest first).
  const previousHospitals = previousAnswers(visits.map((v) => v.hospitalName));
  const previousDischarges = previousAnswers([
    ...visits.map((v) => v.hospitalStay?.dischargeTo),
    ...previousHospitals,
  ]);
  const [page, setPage] = useState<'details' | 'expenses'>('details');
  const [saveError, setSaveError] = useState<string | null>(null);
  const { control, handleSubmit, formState, trigger } = useForm<VisitFormValues>({
    resolver: zodResolver(visitFormSchema),
    defaultValues: prefilledVisitForm(category, visitType, prefill),
  });
  const expenses = useFieldArray({ control, name: 'expenses' });
  // Watched so a row's cost box can give way to "Not known" when its box is ticked.
  const expenseRows = useWatch({ control, name: 'expenses' });
  const [
    type,
    admitted,
    testsDone,
    costCoverage,
    visitCostUnknown,
    referred,
    timeOffWork,
    hadExpenses,
    assisted,
  ] = useWatch({
    control,
    name: [
      'visitType',
      'admitted',
      'testsDone',
      'costCoverage',
      'visitCostUnknown',
      'referred',
      'timeOffWork',
      'hadExpenses',
      'assisted',
    ],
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
      const saved = await addVisit(toNewVisit(values));
      onSaved(saved);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save the visit');
    }
  });

  const questions: readonly VisitQuestion[] = VISIT_QUESTIONS[category];
  const kneeVisit = KNEE_VISIT_CATEGORIES.includes(category);
  // Date of visit is 1; the category's questions follow, and page 2 carries on the numbering.
  const expensesNumber = questions.length + 2;
  const assistanceNumber = questions.length + 3;

  /** One question (and its follow-ups) by key. `n` is its number. */
  const render = (q: VisitQuestion, n: number): ReactNode => {
    switch (q) {
      case 'hospitalName':
        return (
          <FormSuggestionField
            control={control}
            name="hospitalName"
            label="Name of hospital"
            placeholder="Type the name here"
            number={n}
            suggest={suggestHospitals(previousHospitals)}
            noMatchText={NO_HOSPITAL_MATCH}
          />
        );
      case 'reason':
        return (
          <>
            <FormTextField
              control={control}
              name="reason"
              label="Reason for visit"
              number={n}
              placeholder={
                category === 'primary' ? 'Enter reason for visit' : 'Type the reason here'
              }
            />
            {kneeVisit ? (
              <FormCheckbox control={control} name="kneeRelated" label={KNEE_VISIT} />
            ) : null}
          </>
        );
      case 'overnight':
        return (
          <>
            <FormYesNo
              control={control}
              name="admitted"
              label="Were you admitted overnight?"
              number={n}
            />
            {admitted === 'yes' ? (
              <FollowUps>
                <FormDateField
                  control={control}
                  name="admissionDate"
                  label="Admission date"
                  max={localToday()}
                  number={`${n}a`}
                />
                <FormDateField
                  control={control}
                  name="dischargeDate"
                  label="Discharge date"
                  max={localToday()}
                  number={`${n}b`}
                />
                <FormTextField
                  control={control}
                  name="majorProcedure"
                  label="Major surgery/procedure if any"
                  number={`${n}c`}
                  optional
                  placeholder="Type the surgery/procedure here"
                />
                <FormSuggestionField
                  control={control}
                  name="dischargeTo"
                  label="Discharge to"
                  placeholder="Type the hospital here"
                  number={`${n}d`}
                  suggest={suggestHospitals(previousDischarges)}
                  noMatchText={NO_HOSPITAL_MATCH}
                />
              </FollowUps>
            ) : null}
          </>
        );
      case 'location':
        return (
          <FormChoice
            control={control}
            name="location"
            label="Location"
            number={n}
            options={SPECIALIST_LOCATIONS}
            layout="halves"
          />
        );
      case 'tests':
        return (
          <>
            <FormYesNo
              control={control}
              name="testsDone"
              label="Did you have any tests/imaging done?"
              number={n}
            />
            {testsDone === 'yes' ? (
              <FollowUps>
                <FormSelect
                  control={control}
                  name="testDone"
                  label="Tests/procedure done"
                  number={`${n}a`}
                  options={TESTS_AND_PROCEDURES}
                  placeholder="Select a test/procedure"
                />
                {KNEE_TEST_CATEGORIES.includes(category) ? (
                  <FormCheckbox
                    control={control}
                    name="testKneeRelated"
                    label={`Test/imaging was related to ${STUDY.eventOfInterest}`}
                  />
                ) : null}
              </FollowUps>
            ) : null}
          </>
        );
      case 'costType':
        return (
          <>
            <FormSelect
              control={control}
              name="costCoverage"
              label="Type of cost"
              number={n}
              options={COST_COVERAGE}
              placeholder="Select type of cost"
            />
            {costCoverage === 'Out of pocket' ? (
              <FollowUps>
                {visitCostUnknown ? (
                  <Question label="How much did you pay for this visit?" number={`${n}a`}>
                    <Text variant="muted">Not known</Text>
                  </Question>
                ) : (
                  <FormMoneyField
                    control={control}
                    name="visitCost"
                    label="How much did you pay for this visit?"
                    number={`${n}a`}
                    placeholder="Enter cost"
                  />
                )}
                <FormCheckbox control={control} name="visitCostUnknown" label={DONT_KNOW_AMOUNT} />
              </FollowUps>
            ) : null}
            {kneeVisit ? (
              <FormCheckbox control={control} name="kneeRelated" label={KNEE_VISIT} />
            ) : null}
          </>
        );
      case 'referral':
        return (
          <>
            <FormYesNo
              control={control}
              name="referred"
              label="Were you referred for a test/procedure?"
              number={n}
            />
            {referred === 'yes' ? (
              <FollowUps>
                <FormSelect
                  control={control}
                  name="referredFor"
                  label="Test/procedure referred for"
                  number={`${n}a`}
                  options={TESTS_AND_PROCEDURES}
                  placeholder="Select a test/procedure"
                />
                <FormDateField
                  control={control}
                  name="appointmentDate"
                  label="Date of appointment"
                  number={`${n}b`}
                />
              </FollowUps>
            ) : null}
          </>
        );
      case 'employment':
        return (
          <>
            <FormYesNo
              control={control}
              name="timeOffWork"
              label="Did you take any time off paid employment for this visit?"
              number={n}
            />
            {timeOffWork === 'yes' ? (
              <FollowUps>
                <FormDecimalField
                  control={control}
                  name="timeOffWorkHours"
                  label="Number of hours off paid employment"
                  number={`${n}a`}
                  placeholder="0"
                  suffix="hour(s)"
                />
              </FollowUps>
            ) : null}
          </>
        );
    }
  };

  const details = (
    <>
      {type ? null : (
        // Only when the screen was opened without a valid type.
        <FormChoice
          control={control}
          name="visitType"
          label="Type of visit"
          options={VISIT_CATEGORIES[category].types}
        />
      )}
      <FormDateField
        control={control}
        name="date"
        label="Date of visit"
        number={1}
        max={localToday()}
      />
      {questions.map((q, i) => (
        <View key={q} style={styles.question}>
          {render(q, i + 2)}
        </View>
      ))}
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
        number={expensesNumber}
      />
      {hadExpenses === 'yes' ? (
        <FollowUps>
          {/* Its error is about the list as a whole: "Add at least one expense". */}
          <Question
            label="Please specify, with approximate costs:"
            number={`${expensesNumber}a`}
            error={formState.errors.expenses?.message}
          >
            {expenses.fields.map((row, i) => (
              // As in the prototype: the type, the cost and a remove button on one line.
              <View key={row.id} style={styles.expenseRow}>
                <View style={styles.expenseType}>
                  <FormSelect
                    control={control}
                    name={`expenses.${i}.type`}
                    label={`Expense ${i + 1} type`}
                    labelHidden
                    options={EXPENSE_TYPES}
                    placeholder="Select a type"
                  />
                </View>
                <View style={styles.expenseCost}>
                  {expenseRows?.[i]?.unknown ? (
                    <View style={styles.notKnown}>
                      <Text variant="muted">Not known</Text>
                    </View>
                  ) : (
                    <FormMoneyField
                      control={control}
                      name={`expenses.${i}.amount`}
                      label={`Expense ${i + 1} cost`}
                      labelHidden
                      hideCurrency
                    />
                  )}
                  <FormCheckbox
                    control={control}
                    name={`expenses.${i}.unknown`}
                    label="I don't know"
                    accessibleName={`Expense ${i + 1}: I don't know the cost`}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove expense ${i + 1}`}
                  hitSlop={8}
                  onPress={() => expenses.remove(i)}
                  style={({ pressed }) => [styles.expenseRemove, pressed && styles.pressed]}
                >
                  <Icon name="delete" size={18} color={colors.muted} />
                </Pressable>
              </View>
            ))}
            <Button
              label="Add expense"
              icon="add"
              variant="secondary"
              onPress={() => expenses.append({ type: '', amount: '', unknown: false })}
            />
          </Question>
        </FollowUps>
      ) : null}

      <Text style={styles.section} accessibilityRole="header">
        Assistance
      </Text>
      <FormYesNo
        control={control}
        name="assisted"
        label="Did you receive assistance from a relative or a friend for this visit?"
        number={assistanceNumber}
      />
      {assisted === 'yes' ? (
        <FollowUps>
          <FormDecimalField
            control={control}
            name="assistanceHours"
            label="Number of hours of assistance"
            number={`${assistanceNumber}a`}
            placeholder="0"
            suffix="hour(s)"
          />
          <FormDecimalField
            control={control}
            name="assistanceWorkHours"
            label="Number of hours off paid employment"
            number={`${assistanceNumber}b`}
            placeholder="0"
            suffix="hour(s)"
          />
        </FollowUps>
      ) : null}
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

const styles = StyleSheet.create({
  question: { gap: space[12] },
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
  expenseRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  expenseType: { flex: 2 },
  expenseCost: { flex: 1, minWidth: 95, gap: space[8] },
  // As tall as the cost box it replaces.
  notKnown: { height: 43, justifyContent: 'center' },
  // As tall as the boxes beside it, so the icon lines up with them.
  expenseRemove: { width: 22, height: 43, alignItems: 'center', justifyContent: 'center' },
});
