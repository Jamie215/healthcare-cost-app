// Option lists from prototype/questionnaires.js. The prototype marks these as defaults
// pending confirmation against the live Figma component variants.

export const EMPLOYMENT_OPTIONS = [
  'Employed full-time',
  'Employed part-time',
  'Self-employed',
  'Unemployed',
  'Retired',
  'Student',
  'Homemaker',
  'Unable to work',
  'Other',
] as const;

export const INTAKE_EMPLOYMENT_OPTIONS = [
  'Employed full-time',
  'Employed part-time',
  'Self-employed',
  'Homemaking',
  'Student',
  'Volunteer',
  'Social Assistance',
  'WSIB',
  'Disability',
  'Litigation',
  'Temporary sick leave',
  'Accident Insurance',
  'Other',
] as const;

export const INCOME_OPTIONS = [
  'Less than $20,000',
  '$20,000-$39,999',
  '$40,000-$59,999',
  '$60,000-$79,999',
  '$80,000-$100,000',
  'More than $100,000',
  'Prefer not to answer',
] as const;

/** Employment statuses that ask for an occupation in the 3-month check-in. */
export const EMPLOYED_STATUSES = [
  'Employed full-time',
  'Employed part-time',
  'Self-employed',
] as const;

export const CAREGIVING_ROLES = [
  'I have not been a primary caregiver',
  'I have been a primary caregiver. My role has NOT changed',
  'I was a primary caregiver and now I am NO LONGER a primary caregiver',
  'I was NOT a primary caregiver and now I AM a primary caregiver',
] as const;

/** Activities a relative or friend may have helped with (check-in, "Assistance from others"). */
export const ASSISTANCE_ACTIVITIES = [
  'Taking medications',
  'Exercises / rehab',
  'Dressing / undressing',
  'Bathing / showering',
  'Going to the bathroom',
  'Grooming (hair, shaving)',
  'Shopping (groceries)',
  'Meal preparation',
  'Housework',
  'Managing finances',
  'Transportation to the grocery store',
  'Transportation to the bank',
  'Other',
] as const;

export const LIVING_STATUSES = [
  'Living in own home – no hired assistance',
  'Living in own home – hired assistance required',
  'Living in relative’s home – no hired assistance',
  'Living in relative’s home – hired assistance required',
  'Supportive housing / personal care home',
] as const;

/** Living statuses that ask how hired assistance is paid for. */
export const HIRED_ASSISTANCE_STATUSES = [LIVING_STATUSES[1], LIVING_STATUSES[3]] as const;

export const FUNDING_SOURCES = ['Publicly funded', 'Insurance funded', 'Private funded'] as const;

export const ASSISTED_LIVING_TYPES = [
  'Assisted living (group home, retirement home)',
  'Residential care',
  'Long-term care facility, convalescent care, nursing home',
] as const;
