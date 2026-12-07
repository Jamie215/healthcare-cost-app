import { z } from 'zod';

import {
  ASSISTANCE_ACTIVITIES,
  ASSISTED_LIVING_TYPES,
  CAREGIVING_ROLES,
  EMPLOYED_STATUSES,
  EMPLOYMENT_OPTIONS,
  FUNDING_SOURCES,
  HIRED_ASSISTANCE_STATUSES,
  INCOME_OPTIONS,
  INTAKE_EMPLOYMENT_OPTIONS,
  LIVING_STATUSES,
} from '@/data/questionnaire-options';

import { typedToIso } from './dates';
import { parseHundredths } from './number-input';
import {
  EARLIEST_DATE,
  EARLIEST_DATE_MESSAGE,
  isoDate,
  isRealDate,
  localToday,
  timestamp,
} from './visit';

/*
 * The intake questionnaire (2 steps) and the 3-month check-in (5 steps), as in the prototype.
 * Each step has its own form schema, checked when the participant presses Next, and a
 * function that turns its answers into what is saved. As elsewhere, questions start
 * unanswered, follow-ups appear only after the answer that opens them, and every visible
 * question is required. Hidden answers are dropped when saving.
 */

type Ctx = z.RefinementCtx;
const fail = (ctx: Ctx, path: (string | number)[], message: string) =>
  ctx.addIssue({ code: 'custom', path, message });

const yesNo = z.enum(['yes', 'no']).optional();
const text = z.string().optional();
const oneOf = (options: readonly string[], value: string | undefined) =>
  value !== undefined && options.includes(value);

/** "How much time off …?": days and hours, or "None". */
export const timeOffFormSchema = z.object({
  days: z.string().default(''),
  hours: z.string().default(''),
  none: z.boolean().default(false),
});
export type TimeOffForm = z.input<typeof timeOffFormSchema>;
export const emptyTimeOff = (): TimeOffForm => ({ days: '', hours: '', none: false });

/**
 * Days must be whole; hours may have two decimals. Both are needed (0 is an answer) unless
 * "None" is ticked, as in the prototype.
 */
function checkTimeOff(ctx: Ctx, path: string, value: TimeOffForm | undefined) {
  if (value?.none) return;
  const days = value?.days?.trim() ?? '';
  const hours = value?.hours?.trim() ?? '';
  const daysValue = parseHundredths(days);
  if (!days) fail(ctx, [path, 'days'], 'Enter the days, or tick "None"');
  else if (daysValue === null || daysValue % 100 !== 0)
    fail(ctx, [path, 'days'], 'Enter a whole number of days');
  if (!hours) fail(ctx, [path, 'hours'], 'Enter the hours, or tick "None"');
  else if (parseHundredths(hours) === null) fail(ctx, [path, 'hours'], 'Enter hours like 2 or 1.5');
}

/** A date typed as MM/DD/YYYY that is a real day, from 2000 on, and not in the future. */
function checkPastDate(ctx: Ctx, path: string, typed: string | undefined) {
  const iso = typedToIso(typed?.trim() ?? '');
  if (!typed?.trim()) fail(ctx, [path], 'Enter the date');
  else if (iso === null) fail(ctx, [path], 'Enter a date as MM/DD/YYYY');
  else if (!isRealDate(iso)) fail(ctx, [path], 'Enter a valid date');
  else if (iso < EARLIEST_DATE) fail(ctx, [path], EARLIEST_DATE_MESSAGE);
  else if (iso > localToday()) fail(ctx, [path], "The date can't be in the future");
}

const required = (ctx: Ctx, path: string, value: string | undefined, message: string) => {
  if (!value?.trim()) fail(ctx, [path], message);
};

// ---------------------------------------------------------------------------------------
// Intake, step 1: employment status

export const intakeEmploymentSchema = z
  .object({
    employed: yesNo,
    status: text,
    otherStatus: text,
    occupation: text,
    retired: yesNo,
    income: text,
  })
  .superRefine((v, ctx) => {
    if (!v.employed) fail(ctx, ['employed'], 'Choose Yes or No');
    if (v.employed === 'yes') {
      if (!oneOf(INTAKE_EMPLOYMENT_OPTIONS, v.status)) fail(ctx, ['status'], 'Select an option');
      if (v.status === 'Other') {
        required(ctx, 'otherStatus', v.otherStatus, 'Specify your employment status');
      }
      required(ctx, 'occupation', v.occupation, 'Enter your occupation');
    }
    if (v.employed === 'no' && !v.retired) fail(ctx, ['retired'], 'Choose Yes or No');
    if (!oneOf(INCOME_OPTIONS, v.income)) fail(ctx, ['income'], 'Select your household income');
  });
export type IntakeEmploymentForm = z.input<typeof intakeEmploymentSchema>;

// ---------------------------------------------------------------------------------------
// Check-in, step 1: employment status and time off paid work

export const checkinEmploymentSchema = z
  .object({
    changed: yesNo,
    status: text,
    occupation: text,
    timeOff: timeOffFormSchema.optional(),
    income: text,
  })
  .superRefine((v, ctx) => {
    if (!v.changed) fail(ctx, ['changed'], 'Choose Yes or No');
    if (v.changed === 'yes') {
      if (!oneOf(EMPLOYMENT_OPTIONS, v.status)) fail(ctx, ['status'], 'Select an option');
      if (oneOf(EMPLOYED_STATUSES, v.status)) {
        required(ctx, 'occupation', v.occupation, 'Enter your occupation');
      }
    }
    checkTimeOff(ctx, 'timeOff', v.timeOff);
    if (!oneOf(INCOME_OPTIONS, v.income)) fail(ctx, ['income'], 'Select your household income');
  });
export type CheckinEmploymentForm = z.input<typeof checkinEmploymentSchema>;

// Check-in, step 2: homemaking and volunteering
export const homemakingSchema = z
  .object({
    homemaking: timeOffFormSchema.optional(),
    volunteering: timeOffFormSchema.optional(),
  })
  .superRefine((v, ctx) => {
    checkTimeOff(ctx, 'homemaking', v.homemaking);
    checkTimeOff(ctx, 'volunteering', v.volunteering);
  });
export type HomemakingForm = z.input<typeof homemakingSchema>;

// Check-in, step 3: caregiving
export const caregivingSchema = z
  .object({
    role: text,
    /** Days off caregiving because of the knee (the role did not change). */
    timeOff: timeOffFormSchema.optional(),
    changeDate: text,
    reason: text,
    /** Caregiving provided (became a caregiver). */
    provided: timeOffFormSchema.optional(),
  })
  .superRefine((v, ctx) => {
    if (!oneOf(CAREGIVING_ROLES, v.role)) fail(ctx, ['role'], 'Select an answer');
    if (v.role === CAREGIVING_ROLES[1]) checkTimeOff(ctx, 'timeOff', v.timeOff);
    if (v.role === CAREGIVING_ROLES[2] || v.role === CAREGIVING_ROLES[3]) {
      checkPastDate(ctx, 'changeDate', v.changeDate);
      required(ctx, 'reason', v.reason, 'Enter the reason');
    }
    if (v.role === CAREGIVING_ROLES[3]) checkTimeOff(ctx, 'provided', v.provided);
  });
export type CaregivingForm = z.input<typeof caregivingSchema>;

// Check-in, step 4: assistance from others
const activityFormSchema = z.object({
  hours: z.string().default(''),
  workHours: z.string().default(''),
  kneeRelated: z.boolean().default(false),
});

export const assistanceSchema = z
  .object({
    received: yesNo,
    activities: z.array(z.string()).default([]),
    /** One entry per activity, in the order of ASSISTANCE_ACTIVITIES. */
    details: z.array(activityFormSchema).default([]),
  })
  .superRefine((v, ctx) => {
    if (!v.received) fail(ctx, ['received'], 'Choose Yes or No');
    if (v.received !== 'yes') return;
    if (!v.activities.some((a) => oneOf(ASSISTANCE_ACTIVITIES, a))) {
      fail(ctx, ['activities'], 'Select at least one activity');
    }
    ASSISTANCE_ACTIVITIES.forEach((activity, i) => {
      if (!v.activities.includes(activity)) return;
      for (const key of ['hours', 'workHours'] as const) {
        const typed = v.details[i]?.[key]?.trim() ?? '';
        if (!typed) fail(ctx, ['details', i, key], 'Enter the hours');
        else if (parseHundredths(typed) === null) {
          fail(ctx, ['details', i, key], 'Enter hours like 2 or 1.5');
        }
      }
    });
  });
export type AssistanceForm = z.input<typeof assistanceSchema>;
export const emptyAssistance = (): AssistanceForm => ({
  activities: [],
  details: ASSISTANCE_ACTIVITIES.map(() => ({ hours: '', workHours: '', kneeRelated: false })),
});

// Check-in, step 5: living status
export const livingSchema = z
  .object({
    changed: yesNo,
    kneeRelated: yesNo,
    status: text,
    changeDate: text,
    funding: z.array(z.string()).default([]),
    monthlyCharge: text,
    assistedLivingType: text,
  })
  .superRefine((v, ctx) => {
    if (!v.changed) fail(ctx, ['changed'], 'Choose Yes or No');
    if (v.changed !== 'yes') return;
    if (!v.kneeRelated) fail(ctx, ['kneeRelated'], 'Choose Yes or No');
    if (!oneOf(LIVING_STATUSES, v.status)) {
      fail(ctx, ['status'], 'Select an answer');
      return;
    }
    checkPastDate(ctx, 'changeDate', v.changeDate);
    if (oneOf(HIRED_ASSISTANCE_STATUSES, v.status)) {
      if (!v.funding.some((f) => oneOf(FUNDING_SOURCES, f))) {
        fail(ctx, ['funding'], 'Select at least one source of funding');
      }
      const charge = v.monthlyCharge?.trim() ?? '';
      if (!charge) fail(ctx, ['monthlyCharge'], 'Enter the monthly charge');
      else if (parseHundredths(charge) === null) {
        fail(ctx, ['monthlyCharge'], 'Enter an amount like 1200.00');
      }
    }
    if (v.status === LIVING_STATUSES[4] && !oneOf(ASSISTED_LIVING_TYPES, v.assistedLivingType)) {
      fail(ctx, ['assistedLivingType'], 'Select the type of assisted living');
    }
  });
export type LivingForm = z.input<typeof livingSchema>;

// ---------------------------------------------------------------------------------------
// Saved answers

const timeOffSchema = z.union([
  z.object({ none: z.literal(true) }),
  z.object({
    none: z.literal(false),
    days: z.number().int().nonnegative(),
    hours: z.number().nonnegative(),
  }),
]);
export type TimeOff = z.infer<typeof timeOffSchema>;

export const intakeAnswersSchema = z.object({
  employed: z.boolean(),
  status: z.string().optional(),
  otherStatus: z.string().optional(),
  occupation: z.string().optional(),
  retired: z.boolean().optional(),
  income: z.string(),
});

export const checkinAnswersSchema = z.object({
  employment: z.object({
    changed: z.boolean(),
    status: z.string().optional(),
    occupation: z.string().optional(),
    timeOffPaidWork: timeOffSchema,
    income: z.string(),
  }),
  homemaking: z.object({ homemaking: timeOffSchema, volunteering: timeOffSchema }),
  caregiving: z.object({
    role: z.string(),
    timeOff: timeOffSchema.optional(),
    changeDate: isoDate.optional(),
    reason: z.string().optional(),
    provided: timeOffSchema.optional(),
  }),
  assistance: z.object({
    received: z.boolean(),
    activities: z.array(
      z.object({
        activity: z.string(),
        hours: z.number().nonnegative(),
        workHours: z.number().nonnegative(),
        kneeRelated: z.boolean(),
      }),
    ),
  }),
  living: z.object({
    changed: z.boolean(),
    kneeRelated: z.boolean().optional(),
    status: z.string().optional(),
    changeDate: isoDate.optional(),
    funding: z.array(z.string()).optional(),
    monthlyChargeCents: z.number().int().nonnegative().optional(),
    assistedLivingType: z.string().optional(),
  }),
});

export type IntakeAnswers = z.infer<typeof intakeAnswersSchema>;
export type CheckinAnswers = z.infer<typeof checkinAnswersSchema>;

/** A finished questionnaire about to be saved. */
export const newQuestionnaireSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('intake'), answers: intakeAnswersSchema }),
  z.object({ kind: z.literal('checkin'), answers: checkinAnswersSchema }),
]);
/** A saved questionnaire, with the id and time the server assigns. */
export const questionnaireSchema = z.intersection(
  newQuestionnaireSchema,
  z.object({ id: z.string().min(1), submittedAt: timestamp }),
);
export type NewQuestionnaire = z.infer<typeof newQuestionnaireSchema>;
export type Questionnaire = z.infer<typeof questionnaireSchema>;
export type QuestionnaireKind = NewQuestionnaire['kind'];

// ---------------------------------------------------------------------------------------
// From answers on screen to what is saved. Only called after the step's schema has passed.

const number = (typed: string | undefined) => parseHundredths(typed ?? '')! / 100;
const trimmed = (typed: string | undefined) => typed?.trim() || undefined;
const iso = (typed: string | undefined) => typedToIso(typed!.trim())!;
const isYes = (answer: 'yes' | 'no' | undefined) => answer === 'yes';

function toTimeOff(value: TimeOffForm | undefined): TimeOff {
  return value?.none
    ? { none: true }
    : { none: false, days: number(value?.days), hours: number(value?.hours) };
}

export function toIntakeAnswers(form: IntakeEmploymentForm): IntakeAnswers {
  const v = intakeEmploymentSchema.parse(form);
  const employed = isYes(v.employed);
  return {
    employed,
    status: employed ? v.status : undefined,
    otherStatus: employed && v.status === 'Other' ? trimmed(v.otherStatus) : undefined,
    occupation: employed ? trimmed(v.occupation) : undefined,
    retired: employed ? undefined : isYes(v.retired),
    income: v.income!,
  };
}

export type CheckinForms = {
  employment: CheckinEmploymentForm;
  homemaking: HomemakingForm;
  caregiving: CaregivingForm;
  assistance: AssistanceForm;
  living: LivingForm;
};

export function toCheckinAnswers(forms: CheckinForms): CheckinAnswers {
  const e = checkinEmploymentSchema.parse(forms.employment);
  const h = homemakingSchema.parse(forms.homemaking);
  const c = caregivingSchema.parse(forms.caregiving);
  const a = assistanceSchema.parse(forms.assistance);
  const l = livingSchema.parse(forms.living);
  const changed = isYes(e.changed);
  const changedRole = c.role === CAREGIVING_ROLES[2] || c.role === CAREGIVING_ROLES[3];
  const livingChanged = isYes(l.changed);
  const hired = livingChanged && oneOf(HIRED_ASSISTANCE_STATUSES, l.status);
  return {
    employment: {
      changed,
      status: changed ? e.status : undefined,
      occupation: changed && oneOf(EMPLOYED_STATUSES, e.status) ? trimmed(e.occupation) : undefined,
      timeOffPaidWork: toTimeOff(e.timeOff),
      income: e.income!,
    },
    homemaking: { homemaking: toTimeOff(h.homemaking), volunteering: toTimeOff(h.volunteering) },
    caregiving: {
      role: c.role!,
      timeOff: c.role === CAREGIVING_ROLES[1] ? toTimeOff(c.timeOff) : undefined,
      changeDate: changedRole ? iso(c.changeDate) : undefined,
      reason: changedRole ? trimmed(c.reason) : undefined,
      provided: c.role === CAREGIVING_ROLES[3] ? toTimeOff(c.provided) : undefined,
    },
    assistance: {
      received: isYes(a.received),
      activities: isYes(a.received)
        ? ASSISTANCE_ACTIVITIES.flatMap((activity, i) =>
            a.activities.includes(activity)
              ? [
                  {
                    activity,
                    hours: number(a.details[i]?.hours),
                    workHours: number(a.details[i]?.workHours),
                    kneeRelated: a.details[i]?.kneeRelated ?? false,
                  },
                ]
              : [],
          )
        : [],
    },
    living: {
      changed: livingChanged,
      kneeRelated: livingChanged ? isYes(l.kneeRelated) : undefined,
      status: livingChanged ? l.status : undefined,
      changeDate: livingChanged ? iso(l.changeDate) : undefined,
      funding: hired ? FUNDING_SOURCES.filter((f) => l.funding.includes(f)) : undefined,
      monthlyChargeCents: hired ? parseHundredths(l.monthlyCharge ?? '')! : undefined,
      assistedLivingType:
        livingChanged && l.status === LIVING_STATUSES[4] ? l.assistedLivingType : undefined,
    },
  };
}

/**
 * PLACEHOLDER until the study team sets the schedule: the check-in is due this many days
 * after the intake, then this many days after each check-in. The prototype only hid it once done.
 */
export const CHECKIN_INTERVAL_DAYS = 90;

/**
 * Whether Home should ask for this questionnaire, given those already saved.
 * The intake comes first, once. The check-in asks about changes since then, so it waits for
 * the intake and is due `CHECKIN_INTERVAL_DAYS` after the latest questionnaire of either kind:
 * Home never asks for both at once.
 */
export function isDue(kind: QuestionnaireKind, saved: readonly Questionnaire[], now = new Date()) {
  const intakeDone = saved.some((q) => q.kind === 'intake');
  if (kind === 'intake') return !intakeDone;
  if (!intakeDone) return false;
  const last = Math.max(...saved.map((q) => Date.parse(q.submittedAt)));
  return now.getTime() - last >= CHECKIN_INTERVAL_DAYS * 24 * 60 * 60 * 1000;
}
