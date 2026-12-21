import { BOSS_ROSTER, isPlayable, type BossDef } from "./boss.ts";
import { tokenBossName } from "./boss-tokens.ts";

/**
 * The Abominable Snowman's side quest in the Holiday Dungeon (Eric, Dec 19; docs/areas/snowman-quest.md): his wall of ice, broken by
 * spending one boss token of each boss from your account, once and for good; his refereed match (SNOWMAN_MATCH); the golden present
 * behind him (SNOWMAN_PRIZE). Pure: the server spends and grants with these (server/src/snowman-quest.ts), and the maze's card says them.
 *
 * "Each" (the director's call, Dec 21: docs/decisions/2026-12-21-snowman-wall.md) is every live boss: one whose token a player can earn
 * (isPlayable: not a dungeon's, not one for admins first, not the Hidden Boss), the inventory's own list of boss tokens. The same for
 * everyone, whatever they have earned or spent, and the wall's card names the ones still missing.
 */

/** The bosses whose token the wall takes, one each, in the roster's order. */
export const wallBosses = (roster: readonly BossDef[] = BOSS_ROSTER): BossDef[] => roster.filter(isPlayable);

/** The wall's bosses the account holds no token of (`held`: each boss's count), in the roster's order. */
export const wallMissing = (held: Readonly<Record<string, number>>, roster: readonly BossDef[] = BOSS_ROSTER): string[] =>
  wallBosses(roster)
    .filter((b) => !((held[b.id] ?? 0) > 0))
    .map((b) => b.id);

/** "Babur, Alfil and Folio": names joined as a sentence says them. */
const listed = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** The most missing bosses the wall's card names one by one; more, and it says how many. */
export const WALL_NAMES_MAX = 3;

/**
 * What the wall's card says (docs/rules/writing.md): what breaking it takes, and what you still need for it from `held`. Its words
 * name the bosses whose token you lack, up to WALL_NAMES_MAX of them.
 */
export function wallLine(held: Readonly<Record<string, number>>, roster: readonly BossDef[] = BOSS_ROSTER): string {
  const n = wallBosses(roster).length;
  const missing = wallMissing(held, roster);
  const cost = `Breaking this wall takes one token from each of the ${n} bosses.`;
  if (!missing.length) return `${cost} You have one from each, so you can break it now.`;
  if (missing.length > WALL_NAMES_MAX) return `${cost} You still need tokens from ${missing.length} of them.`;
  return `${cost} You still need a token from ${listed(missing.map(tokenBossName))}.`;
}

/** The wall's card's title, and the maze's line while you stand next to the wall. */
export const WALL_TITLE = "A wall of ice";
export const WALL_NOTE = "The Abominable Snowman is behind this wall of ice.";
/** The server's refusals (POST /api/dungeon/snowman/wall). */
export const WALL_SIGN_IN = "Sign in to break this wall.";
export const WALL_SHORT = "You need one token from each boss to break this wall.";
export const WALL_NOT_BROKEN = "The wall couldn't be broken. Try again.";
/** The pop-up as it breaks. */
export const WALL_BROKE = "You broke the wall of ice!";
