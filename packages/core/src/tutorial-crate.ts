import { bonusPool } from "./bonus-crate.ts";
import { rollCrate, type CrateDef, type CrateRoll } from "./crates.ts";
import type { Rng } from "./rng.ts";

/**
 * The free crate for each tutorial part played to its end (Eric, Dec 27; docs/decisions/2026-12-27-tutorial-crates.md; `TUTORIAL.crates`):
 * once an account and part, ever. It opens by itself after the part, with no key, and gives its item alone. The item can never be traded or
 * forged: its copy names its crate with `tutorialCopyCrate` (welcome.ts), which the trade and forge rules refuse.
 *
 * It's any crate a bonus can be (`bonusPool`), each equally likely, at that crate's own odds, for everyone alike: an admin rolls the players'
 * pool too, so the odds shown are true for whoever reads them. It never rolls a bonus.
 */
export const tutorialPool = (): CrateDef[] => bonusPool();

/** Rolls one: the crate, then its item. The server's randomness only. */
export function rollTutorialCrate(rng: Rng, pool: readonly CrateDef[] = tutorialPool()): { crate: CrateDef; roll: CrateRoll } | null {
  if (!pool.length) return null;
  const crate = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]!;
  return { crate, roll: rollCrate(rng, crate) };
}

/** The exact words of its odds (an odds disclosure must be exact), its number from the pool. */
export function tutorialOddsLine(crates: number = tutorialPool().length): string {
  if (crates <= 0) return "The tutorials give no crates for now.";
  const from = crates === 1 ? "It's always the same crate, at that crate's own odds" : `It's one of ${crates} crates, each equally likely, at that crate's own odds`;
  return `The first time you finish each tutorial, you get a free crate that opens right away. ${from}. The item can't be traded or used at the Forge. It never comes with a bonus item or an etching.`;
}
