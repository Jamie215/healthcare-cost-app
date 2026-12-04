import { router } from 'expo-router';
import { useWatch } from 'react-hook-form';

import { FollowUps } from '@/components/fields';
import { FormSelect, FormTextField, FormYesNo } from '@/components/form-fields';
import { QuestionnaireStep, useQuestionnaireForm } from '@/components/questionnaire';
import { INCOME_OPTIONS, INTAKE_EMPLOYMENT_OPTIONS } from '@/data/questionnaire-options';
import { intakeEmploymentSchema, type IntakeEmploymentForm } from '@/domain/questionnaire';

/** Intake, step 1 of 2: employment status and household income. */
export default function IntakeEmployment() {
  const { control, handleSubmit, keep } = useQuestionnaireForm<IntakeEmploymentForm>(
    'intake',
    'employment',
    intakeEmploymentSchema,
    () => ({}),
  );
  const [employed, status] = useWatch({ control, name: ['employed', 'status'] });

  return (
    <QuestionnaireStep
      kind="intake"
      step={1}
      of={2}
      route="/intake"
      heading="Employment status"
      onNext={handleSubmit(() => {
        keep();
        router.push('/intake/medications');
      })}
      onBack={() => {
        keep();
        router.back();
      }}
    >
      <FormYesNo
        control={control}
        name="employed"
        label="Are you currently actively employed?"
        number={1}
      />
      {employed === 'yes' ? (
        <FollowUps>
          <FormSelect
            control={control}
            name="status"
            label="Which of the following best describes your employment status or main activity at the time of enrollment? Select one only."
            number="1a"
            options={INTAKE_EMPLOYMENT_OPTIONS}
            placeholder="Select an option"
          />
          {status === 'Other' ? (
            <FormTextField
              control={control}
              name="otherStatus"
              label="Other, specify"
              placeholder="Specify your employment status"
            />
          ) : null}
          <FormTextField
            control={control}
            name="occupation"
            label="If employed, what was your occupation (e.g. plumber, lawyer, teacher, etc)?"
            number="1b"
            placeholder="Type your occupation here"
          />
        </FollowUps>
      ) : null}
      {employed === 'no' ? (
        <FollowUps>
          <FormYesNo control={control} name="retired" label="Are you retired?" number="1a" />
        </FollowUps>
      ) : null}
      <FormSelect
        control={control}
        name="income"
        label="What best describes your annual household income?"
        number={2}
        options={INCOME_OPTIONS}
        placeholder="Select household income"
      />
    </QuestionnaireStep>
  );
}
