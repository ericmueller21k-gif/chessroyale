import { adminFirst } from "./boss.ts";
import { BOSS_CRATES, CRATES, type CrateDef } from "./crates.ts";
import type { Rng } from "./rng.ts";
import { CRATE_BONUS } from "./settings.ts";

/**
 * The bonus crate (Eric, Nov 24; CRATE_BONUS in settings.ts; docs/decisions/2026-11-24-bonus-crate.md). Every crate opening also has
 * CRATE_BONUS.chance of a bonus: one more crate, which opens right there (Eric, Dec 23: "it automatically opens it right there. So there's
 * never an opportunity for you to actually sell it"; docs/decisions/2026-12-23-bonus-crate-opens.md): you get its item, never the crate or
 * a key. Rolled by the server only (locker.ts openCrate, boss-tokens.ts openBossCrate), its item too, in the opening's one ledger op.
 *
 *   - **The pool:** every crate there is, retired ones too, each equally likely: every series crate (CRATES) and every boss's crate
 *     (BOSS_CRATES). Built from those lists, so a new crate joins it with no change here. Not the Welcome Crate (one per account, its
 *     own rules: it's in neither list), and not the crate of a boss still in the game for admins first (BOSS_ADMIN_FIRST: it would show
 *     unreleased content), except to an admin. The crate just opened may come up.
 *   - **A bonus crate never rolls a bonus** (Eric: "you can't just keep crating into other crates"). (Bonus crates held from before Dec 23
 *     are stored as bonus ones, ledger.ts BONUS_PREFIX, and open with no roll as they always did.)
 */

/** Every crate a bonus can be, each equally likely (admins: also the crates of bosses in the game for admins first). */
export function bonusPool(admin = false): CrateDef[] {
  return [...CRATES, ...BOSS_CRATES.filter((c) => admin || !adminFirst({ id: c.boss }))];
}

/**
 * Rolls an opening's bonus with the opening's own randomness (`rng`: the server's, already used for the item): CRATE_BONUS.chance of
 * a crate from the pool, each equally likely; null, none. `force` (a test switch: the server passes it only
 * where TEST_SWITCHES is "1"): `true`, a bonus for sure, its crate rolled; a crate's id from the pool, that one (any other id: as `true`).
 */
export function rollBonus(rng: Rng, opts: { admin?: boolean; force?: true | string } = {}): CrateDef | null {
  const pool = bonusPool(opts.admin);
  // (No crate to give, e.g. a list emptied in a test: no bonus, never a throw that would fail the opening.)
  if (!pool.length) return null;
  const hit = rng() < CRATE_BONUS.chance;
  const forced = typeof opts.force === "string" ? pool.find((c) => c.id === opts.force) : undefined;
  if (!hit && !opts.force) return null;
  return forced ?? pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]!;
}

/** A share as a percentage, to one decimal place at most ("25%", "8.3%"). */
const pct = (x: number): string => `${Math.round(x * 1000) / 10}%`;

/** On a crate's page in place of the line below, while every one you hold is a bonus crate from before Dec 23: opening it rolls none. */
export const HELD_BONUS_LINE = "A bonus crate gives no bonus item.";

/**
 * The bonus in plain, exact words, as every crate's odds panel and the Handbook show it (an odds disclosure must be exact; the review, Nov
 * 25): which openings roll it (a series or boss crate's: not the Welcome Crate's), the chance, how many crates its item can come from
 * (`crates`: a player's pool, `bonusPool()`), and at which odds. It says what you receive, an item, and never a crate or key (Dec 23).
 */
export function bonusOddsLine(chance: number = CRATE_BONUS.chance, crates: number = bonusPool().length): string {
  if (crates <= 0 || chance <= 0) return "Opening a crate gives no bonus item for now.";
  const from = crates === 1 ? "one crate, at that crate's own odds" : `one of ${crates} crates, each equally likely, at that crate's own odds`;
  return `Opening a series or boss crate also gives a bonus item ${pct(chance)} of the time. It comes from ${from}. A bonus item never gives another.`;
}
