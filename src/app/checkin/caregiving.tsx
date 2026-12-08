import { router } from 'expo-router';
import { useWatch } from 'react-hook-form';

import { STUDY } from '@/config/study';
import { FollowUps } from '@/components/fields';
import { FormChoice, FormDateField, FormTextField } from '@/components/form-fields';
import { FormTimeOff, QuestionnaireStep, useQuestionnaireForm } from '@/components/questionnaire';
import { CAREGIVING_ROLES } from '@/data/questionnaire-options';
import { caregivingSchema, emptyTimeOff, type CaregivingForm } from '@/domain/questionnaire';
import { localToday } from '@/domain/visit';

/** Check-in, step 3 of 5: the participant's role as a primary caregiver. */
export default function CheckinCaregiving() {
  const { control, handleSubmit, keep } = useQuestionnaireForm<CaregivingForm>(
    'checkin',
    'caregiving',
    caregivingSchema,
    () => ({ timeOff: emptyTimeOff(), provided: emptyTimeOff() }),
  );
  const role = useWatch({ control, name: 'role' });
  const [, sameRole, stopped, started] = CAREGIVING_ROLES;

  return (
    <QuestionnaireStep
      kind="checkin"
      step={3}
      of={5}
      route="/checkin/caregiving"
      heading="Caregiving activities"
      intro="This section is asking about your role as a primary caregiver. Definition: Primary caregiver is an individual who is responsible for providing care assistance, companionship, and/or supervision to another person."
      onNext={handleSubmit(() => {
        keep();
        router.push('/checkin/assistance');
      })}
      back="/checkin/homemaking"
      keep={keep}
    >
      <FormChoice
        control={control}
        name="role"
        label="Over the past 3 months,"
        number={1}
        options={CAREGIVING_ROLES}
        layout="list"
      />
      {role === sameRole ? (
        <FollowUps>
          <FormTimeOff
            control={control}
            name="timeOff"
            label={`If you had to take days off from primary caregiving, how many days did you take off as a result of your ${STUDY.eventShort}?`}
            number="1a"
          />
        </FollowUps>
      ) : null}
      {role === stopped || role === started ? (
        <FollowUps>
          <FormDateField
            control={control}
            name="changeDate"
            label="Date of change"
            max={localToday()}
            number="1a"
          />
          <FormTextField
            control={control}
            name="reason"
            label={
              role === stopped
                ? 'Reason for no longer being a primary caregiver'
                : 'Reason for becoming a primary caregiver'
            }
            number="1b"
            placeholder="Type the reason here"
          />
          {role === started ? (
            <FormTimeOff
              control={control}
              name="provided"
              label="How many days of primary caregiving did you provide?"
              number="1c"
            />
          ) : null}
        </FollowUps>
      ) : null}
    </QuestionnaireStep>
  );
}
