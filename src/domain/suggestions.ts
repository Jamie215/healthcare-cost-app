import { normalize } from '@/data/search';

/** One suggestion under a text box: the answer, and a line of detail such as the city. */
export type Suggestion = { value: string; detail?: string };

/** The detail line under one of the participant's own earlier answers. */
export const PREVIOUS_DETAIL = 'You entered this before';

/**
 * The participant's earlier answers to a question, such as the hospitals of their saved
 * visits: newest first, blanks dropped, each name once even if typed with other capitals.
 */
export function previousAnswers(answers: readonly (string | undefined)[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const answer of answers) {
    const value = answer?.trim();
    const key = value ? normalize(value) : '';
    if (!value || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

/**
 * Suggestions with the participant's own earlier answers first, since people tend to go back
 * to the same few places and medications. Before anything is typed, only earlier answers are
 * shown; after typing, the matching ones come first, then the general list (without repeats).
 */
export function withPreviousAnswers(
  typed: string,
  previous: readonly string[],
  general: readonly Suggestion[],
  { limit = 6, previousLimit = 3 } = {},
): Suggestion[] {
  const terms = normalize(typed).split(' ').filter(Boolean);
  const mine = previous
    .filter((p) => terms.every((t) => normalize(p).includes(t)))
    .slice(0, previousLimit);
  if (terms.length === 0) return mine.map((value) => ({ value, detail: PREVIOUS_DETAIL }));
  const mineKeys = new Set(mine.map(normalize));
  return [
    ...mine.map((value) => ({ value, detail: PREVIOUS_DETAIL })),
    ...general.filter((g) => !mineKeys.has(normalize(g.value))),
  ].slice(0, limit);
}
