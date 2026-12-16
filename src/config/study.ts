/**
 * Settings for the study this app runs in. Each study tracks an "event of interest", such as
 * a knee replacement, so it can tell spending related to that event from other healthcare
 * spending. Every question about it is worded from these settings, so another study (a hip
 * replacement, say) changes only this file. The saved answers keep their names
 * (`kneeRelated`); `docs/empower-api.md` says which event they refer to.
 */
export const STUDY = {
  /** The event, as it reads after "related to": "Visit was related to knee replacement". */
  eventOfInterest: 'knee replacement',
  /** A shorter form, as in "days off … as a result of your knee". */
  eventShort: 'knee',
} as const;

/**
 * The location check: how close, in metres, the phone must be to a health place for Home to
 * ask about a visit there. Pharmacies and clinics often sit side by side, so it is small; a
 * phone whose position is less accurate than this is not matched. PLACEHOLDER until the study
 * team sets it, ideally after a pilot.
 */
export const NEARBY_RADIUS_METRES = 100;
