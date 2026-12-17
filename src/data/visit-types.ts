// Visit categories and types, ported from the prototype (prototype/app.js `types`), in the
// prototype's order. `heading` is the group title on its visit-type list.

export const VISIT_CATEGORIES = {
  hospital: {
    label: 'Hospital or emergency care',
    heading: 'Hospital',
    types: ['Emergency Care', 'Hospital'],
  },
  pharmacy: {
    label: 'Pharmacy',
    heading: 'Pharmacy',
    types: ['Pharmacy'],
  },
  primary: {
    label: 'Family doctor or walk-in clinic',
    heading: 'Primary Care',
    types: ['Family Doctor', 'Walk-In Clinic'],
  },
  specialist: {
    label: 'Medical specialist',
    heading: 'Medical Specialists',
    types: [
      'Allergist',
      'Cardiologist',
      'Ear, Nose & Throat (ENT) Specialist',
      'Gastroenterologist',
      'Hematologist',
      'Respirologist',
      'Surgeon',
    ],
  },
  rehab: {
    label: 'Rehabilitation',
    heading: 'Rehabilitation & Therapy',
    types: ['Chiropractor', 'Massage Therapist', 'Occupational Therapist', 'Physiotherapist'],
  },
  clinic: {
    label: 'Specialty clinic',
    heading: 'Specialty Clinics',
    types: ['Nutrition Clinic', 'Pain Management Clinic', 'Sleep Disorder Clinic'],
  },
  other: {
    label: 'Other',
    heading: 'Other',
    types: [
      'Herbalist',
      'Home Care or Community Nurse (CCAC)',
      'Naturopath',
      'Psychologist',
      'Social Worker',
    ],
  },
} as const satisfies Record<string, { label: string; heading: string; types: readonly string[] }>;

export type VisitCategory = keyof typeof VISIT_CATEGORIES;

export const VISIT_CATEGORY_KEYS = Object.keys(VISIT_CATEGORIES) as VisitCategory[];

export type VisitTypeName = (typeof VISIT_CATEGORIES)[VisitCategory]['types'][number];

/**
 * Whether each type of visit is arranged ahead by appointment, so "Add an appointment" offers
 * only those. Emergency care and walk-in clinics aren't booked ahead. Pharmacy and home care
 * stay: vaccines, medication reviews and nurse visits are booked. Every type must be listed, so
 * a new type can't be forgotten.
 */
export const BY_APPOINTMENT: Record<VisitTypeName, boolean> = {
  'Emergency Care': false,
  Hospital: true,
  Pharmacy: true,
  'Family Doctor': true,
  'Walk-In Clinic': false,
  Allergist: true,
  Cardiologist: true,
  'Ear, Nose & Throat (ENT) Specialist': true,
  Gastroenterologist: true,
  Hematologist: true,
  Respirologist: true,
  Surgeon: true,
  Chiropractor: true,
  'Massage Therapist': true,
  'Occupational Therapist': true,
  Physiotherapist: true,
  'Nutrition Clinic': true,
  'Pain Management Clinic': true,
  'Sleep Disorder Clinic': true,
  Herbalist: true,
  'Home Care or Community Nurse (CCAC)': true,
  Naturopath: true,
  Psychologist: true,
  'Social Worker': true,
};

/**
 * DRAFT for the study team to review: everyday words participants might search with, so
 * "GP" finds Family Doctor and "ER" finds Emergency Care. Words already in a type's name
 * ("physio", "chiro") don't need listing. A typed word matches the start of any word here.
 */
export const VISIT_TYPE_ALIASES: Partial<Record<VisitTypeName, readonly string[]>> = {
  'Emergency Care': ['ER', 'ED', 'emergency room', 'emergency department'],
  Hospital: ['inpatient', 'admitted', 'hospital stay'],
  Pharmacy: ['pharmacist', 'drugstore', 'prescription'],
  'Family Doctor': ['GP', 'general practitioner', 'family physician', 'physician', 'Dr'],
  'Walk-In Clinic': ['walkin', 'walk in'],
  Allergist: ['allergy', 'immunologist'],
  Cardiologist: ['heart', 'cardiology'],
  'Ear, Nose & Throat (ENT) Specialist': ['otolaryngologist'],
  Gastroenterologist: ['GI', 'stomach', 'bowel', 'digestive'],
  Hematologist: ['haematologist', 'blood'],
  Respirologist: ['lung', 'breathing', 'pulmonologist', 'respiratory'],
  Surgeon: ['orthopaedic', 'orthopedic', 'surgery', 'operation'],
  Chiropractor: ['chiropractic'],
  'Massage Therapist': ['RMT'],
  'Occupational Therapist': ['OT'],
  Physiotherapist: ['PT', 'physical therapy', 'physical therapist'],
  'Nutrition Clinic': ['dietitian', 'dietician', 'nutritionist', 'diet'],
  'Sleep Disorder Clinic': ['sleep study', 'sleep apnea', 'CPAP'],
  Herbalist: ['herbal', 'herbs'],
  'Home Care or Community Nurse (CCAC)': [
    'home care',
    'PSW',
    'personal support worker',
    'visiting nurse',
    'Ontario Health atHome',
  ],
  Naturopath: ['naturopathic', 'ND'],
  Psychologist: ['psychotherapist', 'counselling', 'counsellor', 'mental health'],
  'Social Worker': ['social work', 'MSW'],
};

export function isVisitCategory(value: unknown): value is VisitCategory {
  return typeof value === 'string' && value in VISIT_CATEGORIES;
}

/**
 * The questions on the first page of the visit form, in order, for each category, as in the
 * latest prototype (prototype/app.js `visitForm` and its screen artwork). "Date of visit" always
 * comes first and isn't listed. The form numbers the questions in this order, and the rules in
 * src/domain/visit.ts check the same list, so the two can't drift apart.
 */
export const VISIT_QUESTIONS = {
  hospital: ['hospitalName', 'reason', 'overnight', 'tests', 'employment'],
  pharmacy: ['tests'],
  primary: ['reason', 'referral', 'employment'],
  specialist: ['reason', 'location', 'referral', 'employment'],
  rehab: ['reason', 'tests', 'employment'],
  // The type of cost comes first; "How much did you pay?" follows only after Out of pocket.
  clinic: ['costType', 'employment'],
  other: ['costType', 'employment'],
} as const satisfies Record<VisitCategory, readonly string[]>;

export type VisitQuestion = (typeof VISIT_QUESTIONS)[VisitCategory][number];

/** Whether a category's form asks this question. */
export const asks = (category: VisitCategory, question: VisitQuestion) =>
  (VISIT_QUESTIONS[category] as readonly VisitQuestion[]).includes(question);

/**
 * Categories with the "Visit was related to knee replacement" checkbox, shown after the reason
 * (or the type of cost). The study team has confirmed these knee-replacement questions stay.
 */
export const KNEE_VISIT_CATEGORIES: readonly VisitCategory[] = [
  'primary',
  'specialist',
  'rehab',
  'clinic',
  'other',
];

/** Hospital visits also ask whether the test or imaging was related to the knee replacement. */
export const KNEE_TEST_CATEGORIES: readonly VisitCategory[] = ['hospital'];

/** Where a specialist visit took place. */
export const SPECIALIST_LOCATIONS = ['Private office', 'Hospital clinic'] as const;

export const COST_COVERAGE = ['OHIP', 'Private insurance', 'Out of pocket'] as const;

export const TESTS_AND_PROCEDURES = [
  'CBC or other blood test',
  'X-ray',
  'MRI',
  'CT scan',
  'Ultrasound',
  'Other',
] as const;

export const EXPENSE_TYPES = [
  'Parking',
  'Meal',
  'Gasoline',
  'Walking aids',
  'Accommodation',
  'Other',
] as const;
