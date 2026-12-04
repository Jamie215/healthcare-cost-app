import { router, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useController,
  useForm,
  type DefaultValues,
  type Resolver,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { useQuestionnaires } from '@/api/questionnaires';
import type { QuestionnaireKind, TimeOffForm } from '@/domain/questionnaire';
import type { z } from 'zod';
import { colors, space } from '@/theme/tokens';

import { Button } from './button';
import { DecimalField } from './decimal-field';
import { Checkbox, Question, type QuestionStyle } from './fields';
import { Screen } from './screen';
import { Sheet } from './sheet';
import { Text } from './text';

const TITLES: Record<QuestionnaireKind, string> = {
  intake: 'Intake questionnaire',
  checkin: 'Check in questionnaire',
};

/**
 * One step of a questionnaire, as in the prototype: the title, "Step 1 out of 5" with a
 * progress bar, the step's heading, its questions, and Next (or Finish) and Go back at the
 * bottom. Leaving with ✕ asks first; the answers so far are kept, and Home offers to continue.
 *
 * Go back goes to the step named in `back`, not to whatever screen came before: after
 * "Continue questionnaire" on Home, the screen before is Home. The first step has no step
 * before it, so its button is "Return Home".
 */
export function QuestionnaireStep({
  kind,
  step,
  route,
  of,
  heading,
  intro,
  nextLabel = 'Next',
  onNext,
  back,
  keep = () => {},
  busy,
  children,
}: {
  kind: QuestionnaireKind;
  /** Its number, from 1. */
  step: number;
  /** Where this step lives, so Home's "Continue questionnaire" can come back to it. */
  route: string;
  of: number;
  heading: string;
  intro?: string;
  nextLabel?: string;
  onNext: () => void;
  /** The step before this one; leave out on the first step. */
  back?: Href;
  /** Stores this step's answers as typed, before leaving it by any button. */
  keep?: () => void;
  busy?: boolean;
  children: ReactNode;
}) {
  const { setProgress } = useQuestionnaires();
  const [confirmExit, setConfirmExit] = useState(false);
  useEffect(() => setProgress(kind, route), [kind, route, setProgress]);

  return (
    <Screen
      header={{ title: TITLES[kind], leading: 'close', onLeading: () => setConfirmExit(true) }}
      footer={
        <View style={styles.footer}>
          <Button label={nextLabel} onPress={onNext} disabled={busy} />
          <Button
            label={back ? 'Go back' : 'Return Home'}
            variant="secondary"
            onPress={() => {
              keep();
              // Back to that step if it is open below this one, or else opens it in this
              // one's place, so the step before is reached either way.
              router.dismissTo(back ?? '/');
            }}
          />
        </View>
      }
    >
      <View style={styles.progress}>
        <Text style={styles.stepText}>
          Step {step} out of {of}
        </Text>
        <View
          style={styles.track}
          role="progressbar"
          aria-label={`Step ${step} out of ${of}`}
          aria-valuemin={0}
          aria-valuemax={of}
          aria-valuenow={step}
        >
          <View style={[styles.bar, { width: `${(step / of) * 100}%` }]} />
        </View>
      </View>
      <View style={styles.headingBlock}>
        <Text style={styles.heading} accessibilityRole="header">
          {heading}
        </Text>
        {intro ? <Text style={styles.intro}>{intro}</Text> : null}
      </View>
      {children}

      <Sheet
        visible={confirmExit}
        title="Exit questionnaire?"
        onClose={() => setConfirmExit(false)}
      >
        <Text>
          You have not finished this questionnaire. Your answers so far are kept, and you can
          continue from Home.
        </Text>
        <Button label="No, continue" onPress={() => setConfirmExit(false)} />
        <Button
          label="Yes, exit"
          variant="secondary"
          onPress={() => {
            setConfirmExit(false);
            keep();
            router.dismissTo('/');
          }}
        />
      </Sheet>
    </Screen>
  );
}

/** The note under each "time off … as a result of your health" question in the prototype. */
export const TIME_OFF_DESCRIPTION =
  'Includes hospitalization, doctor / emergency visits, treatment, and rehabilitation';

/**
 * The form for one step: it starts from the answers given before (when the participant comes
 * back to the step), and `keep` stores the answers as typed, so Go back and Next don't lose them.
 */
export function useQuestionnaireForm<F extends FieldValues>(
  kind: QuestionnaireKind,
  step: string,
  schema: z.ZodType<unknown, F>,
  empty: () => DefaultValues<F>,
) {
  const { draft, saveStep } = useQuestionnaires();
  const form = useForm<F>({
    // zodResolver's types can't follow a generic schema; the schema's input is F.
    resolver: zodResolver(schema as never) as unknown as Resolver<F>,
    defaultValues: (draft(kind)[step] as DefaultValues<F> | undefined) ?? empty(),
  });
  const keep = () => saveStep(kind, step, form.getValues());
  return { ...form, keep };
}

/**
 * "How much time off …?": days and hours side by side, and "None", as in the prototype.
 * Ticking "None" clears and switches off the two boxes.
 */
export function FormTimeOff<T extends FieldValues>({
  control,
  name,
  label,
  ...question
}: QuestionStyle & {
  control: Control<T>;
  name: FieldPathByValue<T, TimeOffForm | undefined>;
  label: string;
}) {
  // The three parts are fields of their own. The casts are safe: `name` points at a TimeOffForm.
  // Taken apart, not kept whole: the React Compiler's lint treats an object holding a `ref` as
  // a ref, and refs must not be read while rendering.
  const {
    field: { ref: daysRef, value: daysValue, onChange: setDays, onBlur: blurDays },
    fieldState: daysState,
  } = useController({ control, name: `${name}.days` as FieldPathByValue<T, string> });
  const {
    field: { ref: hoursRef, value: hoursValue, onChange: setHours, onBlur: blurHours },
    fieldState: hoursState,
  } = useController({ control, name: `${name}.hours` as FieldPathByValue<T, string> });
  const {
    field: { value: isNone, onChange: setNone },
  } = useController({ control, name: `${name}.none` as FieldPathByValue<T, boolean> });
  const error = daysState.error?.message ?? hoursState.error?.message;

  return (
    <Question label={label} {...question} error={error}>
      <View style={styles.timeRow}>
        <View style={styles.timeBox}>
          <DecimalField
            ref={daysRef}
            label={`${label}: days`}
            labelHidden
            placeholder="0"
            value={daysValue ?? ''}
            onChange={setDays}
            onBlur={blurDays}
            editable={!isNone}
          />
        </View>
        <Text style={styles.unit}>day(s)</Text>
        <View style={styles.timeBox}>
          <DecimalField
            ref={hoursRef}
            label={`${label}: hours`}
            labelHidden
            placeholder="0"
            value={hoursValue ?? ''}
            onChange={setHours}
            onBlur={blurHours}
            editable={!isNone}
          />
        </View>
        <Text style={styles.unit}>hr(s)</Text>
      </View>
      <Checkbox
        label="None"
        // Several time-off questions share a screen; each "None" says which one it answers.
        accessibleName={`${label}: none`}
        value={!!isNone}
        onChange={(on) => {
          setNone(on);
          if (on) {
            setDays('');
            setHours('');
          }
        }}
      />
    </Question>
  );
}

const styles = StyleSheet.create({
  footer: { width: '100%', gap: space[12] },
  progress: { gap: space[8] },
  stepText: { fontSize: 12, lineHeight: 16, color: colors.blue500 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.iconCircle, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 4, backgroundColor: colors.blue500 },
  headingBlock: { gap: space[12] },
  heading: { fontFamily: 'Inter-600', fontSize: 18, lineHeight: 24 },
  intro: { fontSize: 12, lineHeight: 16 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  timeBox: { width: 74 },
  unit: { fontSize: 12, marginRight: space[16] },
});
