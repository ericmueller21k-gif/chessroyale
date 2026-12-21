import { BOSS_ROSTER, type BossDef } from "./boss.ts";
import { tokenBosses, tokenBossName } from "./boss-tokens.ts";
import { SNOWMAN_WALL } from "./settings.ts";

/**
 * The Abominable Snowman's side quest in the Holiday Dungeon (Eric, Dec 19; docs/areas/snowman-quest.md): his wall of ice, broken by
 * spending boss tokens from your account, once and for good; his refereed match (SNOWMAN_MATCH); the golden present behind him
 * (SNOWMAN_PRIZE). Pure: the server spends and grants with these (server/src/snowman-quest.ts), and the maze's card says them.
 *
 * The cost (Eric, Dec 21: "Make the cost to fight him actually 5 random boss tokens"; docs/decisions/2026-12-21-snowman-wall.md):
 * SNOWMAN_WALL.tokens of the boss tokens you hold, picked at random by the server. Every token counts once, so a boss you hold several of
 * can give several, and is likelier to. The tokens that count are the ones your inventory shows (core tokenBosses).
 */

/** The wall's cost: how many boss tokens it takes. */
export const wallCost = (): number => SNOWMAN_WALL.tokens;

/** The boss tokens the account holds that the wall can take (`held`: each boss's count), all bosses together. */
export const wallHave = (held: Readonly<Record<string, number>>, roster: readonly BossDef[] = BOSS_ROSTER): number =>
  tokenBosses(roster).reduce((n, b) => n + Math.max(0, Math.floor(held[b.id] ?? 0)), 0);

/**
 * The wall's pick: `n` of the tokens in `held`, drawn at random (`random`: 0 to 1, the server's) without putting one back, each token as
 * likely as any other. Its bosses' ids, one per token taken (a boss twice if two of its tokens were taken), in the roster's order. Null:
 * fewer than `n` held.
 */
export function pickWallTokens(held: Readonly<Record<string, number>>, random: () => number, n = wallCost(), roster: readonly BossDef[] = BOSS_ROSTER): string[] | null {
  const bosses = tokenBosses(roster);
  const pool = bosses.flatMap((b) => Array.from({ length: Math.max(0, Math.floor(held[b.id] ?? 0)) }, () => b.id));
  if (pool.length < n) return null;
  // (A partial shuffle: the first n places, each from what's still in the pool.)
  for (let i = 0; i < n; i++) {
    const j = i + Math.min(pool.length - 1 - i, Math.floor(random() * (pool.length - i)));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const order = new Map(bosses.map((b, i) => [b.id, i]));
  return pool.slice(0, n).sort((a, b) => order.get(a)! - order.get(b)!);
}

/** "Babur, Alfil and Folio": names joined as a sentence says them. */
const listed = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** What the wall's card says (docs/rules/writing.md): what breaking it costs, and how many boss tokens you have. */
export const wallLine = (have: number): string => `Breaking it costs ${wallCost()} boss tokens. You have ${have}.`;

/**
 * Which tokens breaking it took (`taken`: pickWallTokens' ids), as the pop-up says it: "It took one token each from Babur, Alfil, Folio,
 * Moo and Tiger." / "It took 2 tokens from Babur and one each from Alfil, Folio and Moo." / "It took 5 of your Babur tokens."
 */
export function wallTakenLine(taken: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const id of taken) counts.set(id, (counts.get(id) ?? 0) + 1);
  const groups = [...counts].map(([id, n]) => ({ name: tokenBossName(id), n }));
  if (!groups.length) return "";
  if (groups.length === 1) return `It took ${groups[0]!.n === 1 ? `your ${groups[0]!.name} token` : `${groups[0]!.n} of your ${groups[0]!.name} tokens`}.`;
  // (Most first, then the ones it took a single token from, together.)
  const many = groups.filter((g) => g.n > 1).sort((a, b) => b.n - a.n);
  const ones = groups.filter((g) => g.n === 1).map((g) => g.name);
  const parts = many.map((g, i) => `${g.n} ${i === 0 ? "tokens " : ""}from ${g.name}`);
  if (ones.length) parts.push(`one${parts.length ? "" : " token"}${ones.length > 1 ? " each" : ""} from ${listed(ones)}`);
  return `It took ${listed(parts)}.`;
}

/** The wall's card's title, and the maze's line while you stand next to the wall. */
export const WALL_TITLE = "A wall of ice";
export const WALL_NOTE = "The Abominable Snowman is behind this wall of ice.";
/** The server's refusals (POST /api/dungeon/snowman/wall). */
export const WALL_SIGN_IN = "Sign in to break this wall.";
export const WALL_SHORT = `You need ${SNOWMAN_WALL.tokens} boss tokens to break this wall.`;
export const WALL_NOT_BROKEN = "The wall couldn't be broken. Try again.";
/** The card's line when the server can't say where the wall is (no answer yet, or none): nothing has been tried. */
export const WALL_UNKNOWN = "The wall can't be broken right now. Try again soon.";
/** The pop-up as it breaks (with wallTakenLine after it). */
export const WALL_BROKE = "You broke the wall of ice!";
