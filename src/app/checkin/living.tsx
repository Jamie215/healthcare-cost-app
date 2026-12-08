import { router } from 'expo-router';
import { useState } from 'react';
import { useWatch } from 'react-hook-form';

import { STUDY } from '@/config/study';
import { useQuestionnaires } from '@/api/questionnaires';
import { FollowUps } from '@/components/fields';
import {
  FormCheckboxGroup,
  FormChoice,
  FormDateField,
  FormMoneyField,
  FormYesNo,
} from '@/components/form-fields';
import { QuestionnaireStep, useQuestionnaireForm } from '@/components/questionnaire';
import { Text } from '@/components/text';
import {
  ASSISTED_LIVING_TYPES,
  FUNDING_SOURCES,
  HIRED_ASSISTANCE_STATUSES,
  LIVING_STATUSES,
} from '@/data/questionnaire-options';
import {
  livingSchema,
  toCheckinAnswers,
  type CheckinForms,
  type LivingForm,
} from '@/domain/questionnaire';
import { localToday } from '@/domain/visit';

/** Check-in, step 5 of 5: changes in living status. Finish sends the whole check-in. */
export default function CheckinLiving() {
  const { draft, submit } = useQuestionnaires();
  const { control, handleSubmit, keep, getValues } = useQuestionnaireForm<LivingForm>(
    'checkin',
    'living',
    livingSchema,
    () => ({ funding: [] }),
  );
  const [changed, status] = useWatch({ control, name: ['changed', 'status'] });
  const hired = (HIRED_ASSISTANCE_STATUSES as readonly (string | undefined)[]).includes(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = handleSubmit(async () => {
    keep();
    const forms = { ...draft('checkin'), living: getValues() } as Partial<CheckinForms>;
    if (!forms.employment || !forms.homemaking || !forms.caregiving || !forms.assistance) {
      // Only if the app was reopened part-way: the earlier steps' answers are gone.
      router.replace('/checkin');
      return;
    }
    setBusy(true);
    try {
      setError(null);
      await submit({ kind: 'checkin', answers: toCheckinAnswers(forms as CheckinForms) });
      router.replace('/checkin/complete');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your answers');
    } finally {
      setBusy(false);
    }
  });

  return (
    <QuestionnaireStep
      kind="checkin"
      step={5}
      of={5}
      route="/checkin/living"
      heading="Assistive living"
      nextLabel="Finish"
      onNext={finish}
      back="/checkin/assistance"
      keep={keep}
      busy={busy}
    >
      <FormYesNo
        control={control}
        name="changed"
        label="Over the past 3 months, has there been a change to your living status?"
        number={1}
      />
      {changed === 'yes' ? (
        <FollowUps>
          <FormYesNo
            control={control}
            name="kneeRelated"
            label={`Is the change in living status related to your ${STUDY.eventOfInterest}?`}
            number="1a"
          />
          <FormChoice
            control={control}
            name="status"
            label="Which option best describes the change in your living status?"
            number="1b"
            options={LIVING_STATUSES}
            layout="list"
          />
          {status ? (
            <FormDateField
              control={control}
              name="changeDate"
              label="Date of change"
              max={localToday()}
              number="1c"
            />
          ) : null}
          {hired ? (
            <>
              <FormCheckboxGroup
                control={control}
                name="funding"
                label="Please indicate the source of funding and monthly charge."
                number="1d"
                options={FUNDING_SOURCES}
              />
              <FormMoneyField
                control={control}
                name="monthlyCharge"
                label="Monthly charge (per month)"
              />
            </>
          ) : null}
          {status === LIVING_STATUSES[4] ? (
            <FormChoice
              control={control}
              name="assistedLivingType"
              label="Type of assisted living:"
              number="1d"
              options={ASSISTED_LIVING_TYPES}
              layout="list"
            />
          ) : null}
        </FollowUps>
      ) : null}
      {error ? (
        <Text variant="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </QuestionnaireStep>
  );
}
