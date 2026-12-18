/**
 * Match challenges at a battle's start (Dec 18; docs/areas/match-challenges.md): the start's option made into the match's three ids, and
 * the test switch. Light on purpose: App.tsx loads it with the page, and the challenges' rules on the board (match-challenges.ts) come
 * with the game's own code.
 */
import { CHALLENGE_IDS, matchChallengeList, type ChallengeId, type MatchChallengesOption } from "@chessroyale/core";
import { testParams, testSwitchesAllowed } from "./test-switches.ts";

/** The start's option made into this match's three ids (a seed's pick is fixed at the start, so a resumed battle keeps it). */
export function challengeIds(opt: MatchChallengesOption): ChallengeId[] {
  return matchChallengeList(opt).map((c) => c.id);
}

/** The pick's seed for a match that names none: any. */
export const anySeed = () => Math.floor(Math.random() * 2 ** 31);

/**
 * `?challenges=` (a test switch, admins and local only): a solo boss battle started from Boss Battle gets three challenges. `1` (or any
 * word that isn't a challenge's id): three by a random seed; a number: three by that seed; ids by commas (the first mandatory): those.
 * Read as the page opened too, since leaving a match puts the address back to "/".
 */
const ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("challenges");
  } catch {
    return null;
  }
})();
export function challengesSwitch(): MatchChallengesOption | null {
  if (!testSwitchesAllowed()) return null;
  const v = testParams().get("challenges") ?? ASKED;
  if (v === null) return null;
  const ids = v.split(",").filter((x): x is ChallengeId => (CHALLENGE_IDS as readonly string[]).includes(x));
  if (ids.length) return { ids };
  return /^\d+$/.test(v) && v !== "1" ? { seed: Number(v) } : { seed: anySeed() };
}
