import { router } from 'expo-router';
import { useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { STUDY } from '@/config/study';
import { Checkbox, FollowUps, Question } from '@/components/fields';
import { FormCheckbox, FormDecimalField, FormYesNo } from '@/components/form-fields';
import { QuestionnaireStep, useQuestionnaireForm } from '@/components/questionnaire';
import { ASSISTANCE_ACTIVITIES } from '@/data/questionnaire-options';
import { assistanceSchema, emptyAssistance, type AssistanceForm } from '@/domain/questionnaire';
import { space } from '@/theme/tokens';

/**
 * Check-in, step 4 of 5: help from a relative or friend. Each ticked activity asks the hours of
 * help, the hours they took off paid work to give it, and whether it was because of the knee.
 */
export default function CheckinAssistance() {
  const { control, handleSubmit, keep, setValue, formState } = useQuestionnaireForm<AssistanceForm>(
    'checkin',
    'assistance',
    assistanceSchema,
    emptyAssistance,
  );
  const [received, activities] = useWatch({ control, name: ['received', 'activities'] });
  const ticked = activities ?? [];

  const toggle = (activity: string, on: boolean) =>
    setValue(
      'activities',
      ASSISTANCE_ACTIVITIES.filter((a) => (a === activity ? on : ticked.includes(a))),
      // Once Next has been pressed, ticking one clears the "Select at least one" message.
      { shouldValidate: formState.isSubmitted },
    );

  return (
    <QuestionnaireStep
      kind="checkin"
      step={4}
      of={5}
      route="/checkin/assistance"
      heading="Assistance from others"
      onNext={handleSubmit(() => {
        keep();
        router.push('/checkin/living');
      })}
      back="/checkin/caregiving"
      keep={keep}
    >
      <FormYesNo
        control={control}
        name="received"
        label="Over the past 3 months, have you received assistance from a relative or a friend for health care, personal care, shopping, household activities, or transportation because of your health? (Check all that apply)"
        number={1}
      />
      {received === 'yes' ? (
        <FollowUps>
          <Question
            label="Which activities did you get help with?"
            number="1a"
            error={formState.errors.activities?.message}
          >
            <View role="group" aria-label="Which activities did you get help with?">
              {ASSISTANCE_ACTIVITIES.map((activity, i) => (
                <View key={activity}>
                  <Checkbox
                    label={activity}
                    value={ticked.includes(activity)}
                    onChange={(on) => toggle(activity, on)}
                  />
                  {ticked.includes(activity) ? (
                    <View style={styles.details}>
                      <FormDecimalField
                        control={control}
                        name={`details.${i}.hours`}
                        label={`${activity}: number of hours of assistance`}
                        placeholder="0"
                        suffix="hr(s)"
                      />
                      <FormDecimalField
                        control={control}
                        name={`details.${i}.workHours`}
                        label={`${activity}: number of hours off paid employment`}
                        placeholder="0"
                        suffix="hr(s)"
                      />
                      <FormCheckbox
                        control={control}
                        name={`details.${i}.kneeRelated`}
                        label={`Assistance was needed because of ${STUDY.eventOfInterest}`}
                      />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </Question>
        </FollowUps>
      ) : null}
    </QuestionnaireStep>
  );
}

const styles = StyleSheet.create({
  details: { gap: space[16], paddingLeft: space[32], paddingVertical: space[8] },
});
