import { router } from 'expo-router';

import {
  FormTimeOff,
  QuestionnaireStep,
  TIME_OFF_DESCRIPTION,
  useQuestionnaireForm,
} from '@/components/questionnaire';
import { emptyTimeOff, homemakingSchema, type HomemakingForm } from '@/domain/questionnaire';

/** Check-in, step 2 of 5: time off homemaking and volunteering. */
export default function CheckinHomemaking() {
  const { control, handleSubmit, keep } = useQuestionnaireForm<HomemakingForm>(
    'checkin',
    'homemaking',
    homemakingSchema,
    () => ({ homemaking: emptyTimeOff(), volunteering: emptyTimeOff() }),
  );

  return (
    <QuestionnaireStep
      kind="checkin"
      step={2}
      of={5}
      route="/checkin/homemaking"
      heading="Homemaking activities"
      onNext={handleSubmit(() => {
        keep();
        router.push('/checkin/caregiving');
      })}
      onBack={() => {
        keep();
        router.back();
      }}
    >
      <FormTimeOff
        control={control}
        name="homemaking"
        label="Over the past 3 months, how much time off homemaking activities did you take off as a result of your health?"
        description={TIME_OFF_DESCRIPTION}
        number={1}
      />
      <FormTimeOff
        control={control}
        name="volunteering"
        label="Over the past 3 months, how much time off volunteer activities did you take off as a result of your health?"
        description={TIME_OFF_DESCRIPTION}
        number={2}
      />
    </QuestionnaireStep>
  );
}
