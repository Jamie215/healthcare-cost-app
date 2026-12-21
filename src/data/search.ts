import { ONTARIO_HOSPITALS, type Hospital } from './hospitals';
import { MEDICATION_SUGGESTIONS } from './medications';
import { VISIT_CATEGORIES, VISIT_CATEGORY_KEYS, VISIT_TYPE_ALIASES } from './visit-types';

export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/*
 * Each list is prepared once, when the app starts: names are tidied (lowercase, no accents or
 * punctuation) here instead of on every keystroke. With 51 hospitals and 25 medications
 * either way is fast; this keeps it fast if the lists grow, such as a full drug list.
 */
const HOSPITAL_INDEX = ONTARIO_HOSPITALS.map((hospital) => ({
  hospital,
  name: normalize(hospital.name),
  haystack: normalize(`${hospital.name} ${hospital.city} ${hospital.aliases}`),
}));

const MEDICATION_INDEX = MEDICATION_SUGGESTIONS.map((name) => ({ name, key: normalize(name) }));

/** Names that start with what was typed come first, then the rest in A–Z order. */
const startsFirst = (q: string) => (a: { key: string; label: string }, b: typeof a) =>
  Number(b.key.startsWith(q)) - Number(a.key.startsWith(q)) || a.label.localeCompare(b.label);

/** Matches hospital names, cities and aliases after two characters, like the prototype. */
export function searchHospitals(query: string, limit = 6): Hospital[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const terms = q.split(' ');
  const order = startsFirst(q);
  return HOSPITAL_INDEX.filter((h) => terms.every((t) => h.haystack.includes(t)))
    .sort((a, b) =>
      order({ key: a.name, label: a.hospital.name }, { key: b.name, label: b.hospital.name }),
    )
    .slice(0, limit)
    .map((h) => h.hospital);
}

/** A name without a leading "the", so "The Ottawa Hospital" matches "Ottawa Hospital". */
const withoutThe = (normalized: string) => normalized.replace(/^the /, '');

/**
 * The hospital list's name for a place OpenStreetMap names, so the same hospital isn't saved
 * under two spellings (the study's analysis groups visits by hospital). Returns the list's name
 * when the place is clearly one of its hospitals, and otherwise OpenStreetMap's name unchanged.
 *
 * Careful by design, since a wrong hospital is worse than a second spelling:
 * - the same name, ignoring case, accents, punctuation and a leading "the", or
 * - a name of two or more words found, as whole words, in exactly one hospital's name
 *   ("University Hospital" is "University Hospital – London Health Sciences Centre").
 * Not the other way round: "Royal Victoria Hospital" in Barrie contains "Victoria Hospital",
 * a different hospital in London. Aliases aren't used: they are search words, not names.
 */
export function matchHospital(placeName: string): string {
  const name = withoutThe(normalize(placeName));
  if (!name) return placeName;
  const exact = HOSPITAL_INDEX.find((h) => withoutThe(h.name) === name);
  if (exact) return exact.hospital.name;
  if (name.split(' ').length < 2) return placeName;
  const within = HOSPITAL_INDEX.filter((h) => ` ${h.name} `.includes(` ${name} `));
  return within.length === 1 ? within[0]!.hospital.name : placeName;
}

/** Filters medication suggestions by brand or generic name. Empty query returns all. */
export function searchMedications(query: string): string[] {
  const q = normalize(query);
  const terms = q.split(' ').filter(Boolean);
  const order = startsFirst(q);
  return MEDICATION_INDEX.filter((m) => terms.every((t) => m.key.includes(t)))
    .sort((a, b) => order({ key: a.key, label: a.name }, { key: b.key, label: b.name }))
    .map((m) => m.name);
}

/** Every visit type, prepared once for searching, with its group's heading words. */
const VISIT_TYPE_INDEX = VISIT_CATEGORY_KEYS.map((category) => ({
  category,
  headingWords: normalize(VISIT_CATEGORIES[category].heading).split(' '),
  types: VISIT_CATEGORIES[category].types.map((type) => ({
    type,
    key: normalize(type),
    aliasWords: normalize((VISIT_TYPE_ALIASES[type] ?? []).join(' '))
      .split(' ')
      .filter(Boolean),
  })),
}));

/** A group heading counts only from this many letters, so "ther" doesn't match "Other". */
const HEADING_MIN_LETTERS = 5;

/**
 * The visit types to show for what has been typed, by group. Every word typed must either
 * - appear in the type's name ("physio" finds Physiotherapist),
 * - start one of its everyday words in VISIT_TYPE_ALIASES ("GP" finds Family Doctor), or
 * - start a word of its group's heading, from five letters ("rehab" lists the whole group).
 * Groups with no match are left out; nothing typed lists them all.
 */
export function searchVisitTypes(query: string) {
  const terms = normalize(query).split(' ').filter(Boolean);
  return VISIT_TYPE_INDEX.map(({ category, headingWords, types }) => {
    const inHeading = (term: string) =>
      term.length >= HEADING_MIN_LETTERS && headingWords.some((w) => w.startsWith(term));
    return {
      category,
      types: types
        .filter((t) =>
          terms.every(
            (term) =>
              t.key.includes(term) ||
              t.aliasWords.some((w) => w.startsWith(term)) ||
              inHeading(term),
          ),
        )
        .map((t) => t.type),
    };
  }).filter((g) => g.types.length > 0);
}
