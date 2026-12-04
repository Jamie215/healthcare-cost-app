import { router } from 'expo-router';
import { useWatch } from 'react-hook-form';

import { FollowUps } from '@/components/fields';
import { FormSelect, FormTextField, FormYesNo } from '@/components/form-fields';
import {
  FormTimeOff,
  QuestionnaireStep,
  TIME_OFF_DESCRIPTION,
  useQuestionnaireForm,
} from '@/components/questionnaire';
import {
  EMPLOYED_STATUSES,
  EMPLOYMENT_OPTIONS,
  INCOME_OPTIONS,
} from '@/data/questionnaire-options';
import {
  checkinEmploymentSchema,
  emptyTimeOff,
  type CheckinEmploymentForm,
} from '@/domain/questionnaire';

/** Check-in, step 1 of 5: employment, time off paid work, and household income. */
export default function CheckinEmployment() {
  const { control, handleSubmit, keep } = useQuestionnaireForm<CheckinEmploymentForm>(
    'checkin',
    'employment',
    checkinEmploymentSchema,
    () => ({ timeOff: emptyTimeOff() }),
  );
  const [changed, status] = useWatch({ control, name: ['changed', 'status'] });
  const employed = (EMPLOYED_STATUSES as readonly (string | undefined)[]).includes(status);

  return (
    <QuestionnaireStep
      kind="checkin"
      step={1}
      of={5}
      route="/checkin"
      heading="Employment status and time-off work from paid employment"
      onNext={handleSubmit(() => {
        keep();
        router.push('/checkin/homemaking');
      })}
      keep={keep}
    >
      <FormYesNo
        control={control}
        name="changed"
        label="Has there been any change to your employment status over the last 3 months?"
        number={1}
      />
      {changed === 'yes' ? (
        <FollowUps>
          <FormSelect
            control={control}
            name="status"
            label="Which of the following best describes your current employment status or main activity?"
            number="1a"
            options={EMPLOYMENT_OPTIONS}
          />
          {employed ? (
            <FormTextField
              control={control}
              name="occupation"
              label="If employed, what is your occupation (e.g. plumber, lawyer, teacher, etc)?"
              number="1b"
              placeholder="Type your occupation here"
            />
          ) : null}
        </FollowUps>
      ) : null}
      <FormTimeOff
        control={control}
        name="timeOff"
        label="Over the past 3 months, how much time off paid employment did you take off as a result of your health?"
        description={TIME_OFF_DESCRIPTION}
        number={2}
      />
      <FormSelect
        control={control}
        name="income"
        label="What best describes your annual household income?"
        number={3}
        options={INCOME_OPTIONS}
        placeholder="Select household income"
      />
    </QuestionnaireStep>
  );
}
