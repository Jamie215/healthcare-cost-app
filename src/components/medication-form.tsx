import { zodResolver } from '@hookform/resolvers/zod';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { useMedications } from '@/api/medications';
import { DOSE_UNITS } from '@/data/medications';
import { searchMedications } from '@/data/search';
import { COST_COVERAGE } from '@/data/visit-types';
import {
  emptyMedicationForm,
  medicationFormSchema,
  refillForm,
  toNewMedication,
  type MedicationFormValues,
} from '@/domain/medication';
import { DONT_KNOW_AMOUNT } from '@/domain/visit';
import { previousAnswers, withPreviousAnswers } from '@/domain/suggestions';
import { colors, radius, space } from '@/theme/tokens';

import { Button } from './button';
import { FollowUps, Question } from './fields';
import {
  FormCheckbox,
  FormDateField,
  FormDecimalField,
  FormMoneyField,
  FormMultiSelect,
  FormSelect,
  FormSuggestionField,
} from './form-fields';
import { useLabelPhoto } from './label-photo';
import { Screen } from './screen';
import { SelectField } from './select-field';
import { Text } from './text';

const NO_MEDICATION_MATCH = 'No suggestions found. You can enter the medication name manually.';

/**
 * The prototype's three medication forms, which ask the same questions:
 * - "new": "Add a new medication", typed in
 * - "refill": "Add a refill", which starts from an earlier entry's details
 * - "label": "Review information", typed in from a photo of the label
 */
export type MedicationFormMode = 'new' | 'refill' | 'label';

const TITLES: Record<MedicationFormMode, string> = {
  new: 'Add a new medication',
  refill: 'Add a refill',
  label: 'Review information',
};

export function MedicationForm({
  mode,
  fromIntake = false,
  onSaved = fromIntake
    ? // The intake's medication step lists what was added; go straight back to it.
      () => router.dismissTo('/intake/medications')
    : () => router.replace('/medications/saved'),
}: {
  mode: MedicationFormMode;
  /** Opened from the intake questionnaire's "What medications are you currently taking?". */
  fromIntake?: boolean;
  onSaved?: () => void;
}) {
  const { medications, addMedication } = useMedications();
  const photo = useLabelPhoto();
  const [saveError, setSaveError] = useState<string | null>(null);
  // For a refill: the earlier entry it repeats. The rest of the form appears once it's chosen.
  const [refillOf, setRefillOf] = useState<string | undefined>(undefined);
  const { control, handleSubmit, formState, reset, setValue } = useForm<MedicationFormValues>({
    resolver: zodResolver(medicationFormSchema),
    defaultValues: emptyMedicationForm(),
  });
  const [takenDaily, costTypes, outOfPocketUnknown] = useWatch({
    control,
    name: ['takenDaily', 'costTypes', 'outOfPocketUnknown'],
  });
  const outOfPocket = costTypes?.includes('Out of pocket') ?? false;

  // One choice per medication name, from the most recent entry (the list is newest first).
  const previousNames = previousAnswers(medications.map((m) => m.name));
  // Medications already logged come first: refills and repeat entries are common.
  const suggestMedications = (typed: string) =>
    withPreviousAnswers(
      typed,
      previousNames,
      typed.trim() ? searchMedications(typed).map((value) => ({ value })) : [],
    );

  const save = handleSubmit(async (values) => {
    try {
      setSaveError(null);
      await addMedication(toNewMedication(values, mode === 'new' ? 'typed' : mode));
      if (mode === 'label') photo.setUri(null);
      onSaved();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save the medication');
    }
  });

  const showDetails = mode !== 'refill' || refillOf !== undefined;
  // "Add a refill" asks which medication first; the others ask its name.
  const nameQuestion =
    mode === 'refill' ? (
      <>
        <SelectField
          label="Select a previously logged medication to record a refill"
          number={1}
          options={previousNames}
          value={refillOf}
          placeholder={previousNames.length ? 'Select a refill' : 'No medications logged'}
          onChange={(name) => {
            const previous = medications.find((m) => m.name === name);
            if (!previous) return;
            setRefillOf(name);
            reset(refillForm(previous));
          }}
        />
        {previousNames.length === 0 ? (
          <Text variant="muted">
            You haven&apos;t logged any medications yet. Add a new medication first.
          </Text>
        ) : null}
        {refillOf ? (
          <Text variant="muted">
            We&apos;ve filled in your previous details. You can edit any information if needed.
          </Text>
        ) : null}
      </>
    ) : mode === 'label' ? (
      <FormSuggestionField
        control={control}
        name="name"
        label="Medication Name"
        number={1}
        placeholder="Enter medication name"
        suggest={suggestMedications}
        noMatchText={NO_MEDICATION_MATCH}
      />
    ) : (
      <FormSuggestionField
        control={control}
        name="name"
        label="Name of medication"
        number={1}
        placeholder="Type the medication name here"
        suggest={suggestMedications}
        noMatchText={NO_MEDICATION_MATCH}
      />
    );

  return (
    <Screen
      header={{ title: TITLES[mode], leading: mode === 'label' ? 'close' : 'back' }}
      footer={
        mode === 'label' ? (
          <View style={styles.footer}>
            <Button label="Save medication" onPress={save} disabled={formState.isSubmitting} />
            <Button
              label="Retake photo"
              variant="secondary"
              onPress={() =>
                router.replace({
                  pathname: '/medications/upload',
                  params: fromIntake ? { from: 'intake' } : {},
                })
              }
            />
          </View>
        ) : showDetails ? (
          <Button
            // The prototype's intake says "Save medication"; "Add a cost" says "Add medication".
            label={fromIntake ? 'Save medication' : 'Add medication'}
            onPress={save}
            disabled={formState.isSubmitting}
          />
        ) : undefined
      }
    >
      {mode === 'label' ? (
        <View style={styles.intro}>
          <Text style={styles.introTitle} accessibilityRole="header">
            Review your medication label
          </Text>
          <Text style={styles.introText}>Enter the information from your photo</Text>
          {photo.uri ? (
            <Image
              source={{ uri: photo.uri }}
              style={styles.photo}
              contentFit="contain"
              accessibilityLabel="Your photo of the medication label"
            />
          ) : null}
        </View>
      ) : null}

      {nameQuestion}

      {showDetails ? (
        <>
          <Question label="Dose" number={2}>
            <View style={styles.row}>
              <View style={styles.grow}>
                <FormDecimalField
                  control={control}
                  name="dose"
                  label="Dose"
                  labelHidden
                  placeholder="Type the dose"
                />
              </View>
              <View style={styles.unit}>
                <FormSelect
                  control={control}
                  name="doseUnit"
                  label="Dose unit"
                  labelHidden
                  options={DOSE_UNITS}
                  placeholder="Unit"
                />
              </View>
            </View>
          </Question>
          <FormDecimalField
            control={control}
            name="pillsPerDose"
            label="Pills per dose"
            number={3}
            placeholder="# of pills"
            suffix="per dose"
          />
          <FormDecimalField
            control={control}
            name="dosesPerDay"
            label="Doses per day"
            number={4}
            placeholder="# of doses"
            suffix="per day"
          />
          <View style={styles.days}>
            <FormDecimalField
              control={control}
              name="days"
              label="How many days?"
              number={5}
              placeholder="# of days"
              suffix="day(s)"
              optional={takenDaily}
              editable={!takenDaily}
            />
            <FormCheckbox
              control={control}
              name="takenDaily"
              label="Taken daily"
              onChange={(daily) => {
                // "How many days?" doesn't apply to a medication taken every day.
                if (daily) setValue('days', '');
              }}
            />
          </View>
          <Question label="Start / end date" number={6} optional>
            <View style={styles.row}>
              <View style={styles.grow}>
                <FormDateField
                  control={control}
                  name="startDate"
                  label="Start date (optional)"
                  labelHidden
                />
              </View>
              <Text style={styles.dash} aria-hidden>
                -
              </Text>
              <View style={styles.grow}>
                <FormDateField
                  control={control}
                  name="endDate"
                  label="End date (optional)"
                  labelHidden
                />
              </View>
            </View>
          </Question>

          <Text style={styles.section} accessibilityRole="header">
            Costs for this refill
          </Text>
          <FormMultiSelect
            control={control}
            name="costTypes"
            label="Type of cost"
            number={7}
            options={COST_COVERAGE}
          />
          {outOfPocket ? (
            <FollowUps>
              {outOfPocketUnknown ? (
                <Question label="Out-of-pocket cost for this medication" number="7a">
                  <Text variant="muted">Not known</Text>
                </Question>
              ) : (
                <FormMoneyField
                  control={control}
                  name="outOfPocket"
                  label="Out-of-pocket cost for this medication"
                  number="7a"
                  placeholder="Enter out-of-pocket cost"
                />
              )}
              <FormCheckbox control={control} name="outOfPocketUnknown" label={DONT_KNOW_AMOUNT} />
            </FollowUps>
          ) : null}
          {saveError ? <Text variant="error">{saveError}</Text> : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { width: '100%', gap: space[12] },
  intro: { gap: space[12], alignItems: 'center' },
  introTitle: { fontFamily: 'Inter-600', fontSize: 20, lineHeight: 24, textAlign: 'center' },
  introText: { textAlign: 'center' },
  photo: {
    width: '100%',
    height: 180,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space[8] },
  grow: { flex: 1 },
  unit: { width: 96 },
  dash: { lineHeight: 43 },
  days: { gap: space[4] },
  section: { fontFamily: 'Inter-600', fontSize: 16, lineHeight: 20, marginTop: space[8] },
});
