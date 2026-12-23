import { BOSS_BRAIN, BOSS_BRAINS, BOSS_POWERS, type BossBrain } from "@chessroyale/core";
import { account } from "./account.ts";
import { prefetchMaia } from "./maia.ts";

/**
 * Testing, admins only: the boss's brain in Boss alone (?brain=<id>), "" for each boss's own (BOSS_BRAIN: every boss
 * on Maia, no guard, the bridge band, Stockfish at the top). (No picker in the boss menu any more, and an old pick
 * remembered on a device no longer counts: Eric, Oct 25.)
 */
const known = (v: unknown): v is BossBrain => (BOSS_BRAINS as readonly unknown[]).includes(v);

export const isAdmin = () => !!account().profile?.admin;

/**
 * Testing, admins only: the "Engine move" button (Stockfish's best move played for you) shows in Boss alone
 * (`bossAlone`: you alone against a boss, on this device) and nowhere else. Online matches never have it.
 */
export const engineMoveAllowed = (bossAlone: boolean) => BOSS_POWERS.engineMoveButton && bossAlone && isAdmin();
/**
 * Testing, admins only, any boss battle on this device (Boss alone, a solo Battle Tower floor; Nov 13 the Hidden Boss's "Win this
 * form", Nov 20 every boss's "Win this match": docs/decisions/2026-11-20-admin-win-match.md): the 🏆 (SoloMatch.winForm). Never for a
 * player.
 */
export const winFormAllowed = (bossOn: boolean) => bossOn && isAdmin();

/** The brain an admin asked for in the link ("" for the boss's own). */
export function pickedBrain(): BossBrain | "" {
  const q = new URLSearchParams(location.search).get("brain");
  return known(q) ? q : "";
}

/**
 * Whether this device may run Maia at all: an admin's (Maia on every boss, Eric, Oct 12); a player's only once the
 * Maia brain is on for players (BOSS_BRAIN.forPlayers). A player's device never downloads it before that.
 */
export const maiaAllowed = () => BOSS_BRAIN.forPlayers || isAdmin();

/**
 * Maia's files fetched as a screen that leads to a boss battle opens (Boss Battle, the tower's clerk, the dungeon; Dec 23), so she's
 * there for the first moves on a slow line. Only where Maia may play, and not for a guest or on a data-saver line: theirs come with the
 * battle, as before. Once a page, and nothing when they're saved already (prefetchMaia).
 */
export function maiaEarly(): void {
  const saver = typeof navigator !== "undefined" && (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  if (maiaAllowed() && account().profile?.user.signedIn && !saver) prefetchMaia();
}

/**
 * The brain a solo boss battle asks for: an admin's pick in Boss alone (`bossAlone`; elsewhere each boss's own), and
 * whether Maia may play here.
 */
export function soloBrain(bossAlone: boolean): { picked: BossBrain | ""; maia: boolean } {
  return { picked: bossAlone && isAdmin() ? pickedBrain() : "", maia: maiaAllowed() };
}

/** Whether a Boss alone battle at one of these strengths could use Maia (to fetch its files ahead). */
export function maiaLikely(strengths: readonly number[]): boolean {
  const { picked, maia } = soloBrain(true);
  return maia && picked !== "stockfish" && strengths.some((s) => s < BOSS_BRAIN.stockfishFrom);
}
