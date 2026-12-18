/**
 * Which translations run well past their English (Eric, Dec 18: "if we know it's going to be longer than a certain amount that it was
 * before, we just have to run an extra check on it to see what the layout then looks like"; docs/rules/eric.md, the languages rule).
 * A longer translation is allowed: these are only listed, by the files' own test (packages/app/test/i18n.test.ts) and by the layout guard
 * (e2e/languages.spec.ts), which says for each whether a screen it measures showed it. Used by the tests only, never by the game.
 */

/** Longer than the English by more than this share of its characters (0.2: more than a fifth longer) is listed for the layout check. */
export const LONGER_BY = 0.2;

export interface Longer {
  key: string;
  english: string;
  theirs: string;
}

/** The keys of `theirs` whose text runs longer than English's by more than `LONGER_BY`, in characters (a letter with an accent is one). */
export function longerKeys(en: Record<string, string>, theirs: Record<string, string>): Longer[] {
  const chars = (s: string) => [...s].length;
  return Object.entries(theirs)
    .filter(([key, text]) => key in en && chars(text) > chars(en[key]!) * (1 + LONGER_BY))
    .map(([key, text]) => ({ key, english: en[key]!, theirs: text }));
}
