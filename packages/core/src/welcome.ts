import { adminFirst } from "./boss.ts";
import { BOSS_CRATES, FISCHER, HUNCHESS_RIDES, isHunchess, itemDef, type CrateDef, type CrateRoll, type ItemDef } from "./crates.ts";
import type { Rng } from "./rng.ts";
import { WEEKLY_CUP, WELCOME_GIFT, XP } from "./settings.ts";
import { levelOf } from "./xp.ts";

/**
 * The HunChess Welcome Crate (Eric, Nov 6; docs/decisions/2026-11-06-welcome-crate.md): "you get it for completing 5 games in any
 * mode or any boss. It contains a special HunChess-colored random rider, with a HunChess-theme gold and black crate. Never
 * tradeable. Purity isn't listed for these. Limit one per account."
 *
 *   - Two of them (Eric: "the first one you get after 5 games, the next one you get after 25"; Nov 27: the first "given when you open
 *     the game for the first time", both "only openable after level 5"): each given once per account, ever, by the server
 *     (server/welcome.ts: a stored row keyed by the account and the milestone, 5 or 25, checked and set in one statement), the first on
 *     a signed-in account's first visit and the second at 25 finished games (`welcomeGamesNeeded`). Never in CRATES (the Crates tab
 *     can't open one free) nor BOSS_CRATES.
 *   - Its prize: one of every ride's HunChess colorway (HUNCHESS_RIDES in crates.ts), each as likely, rolled by the server; the second
 *     never gives the ride the first gave (while another is left). Not an admins-first boss's ride (`welcomeRide`, Nov 23).
 *   - Never tradeable, never listable (`tradeable`, every path that would move an item between accounts asks it), and no purity
 *     is shown for the crate or its rides.
 */

/** Its id (the opening's `{crate}`, and `items.crate` on its prize). */
export const WELCOME_CRATE_ID = "welcome-hunchess";

/** The Welcome Chest's id (Dec 23; welcome-chest.ts), here for `tradeable`: `items.crate` on everything it gives. */
export const WELCOME_CHEST_ID = "welcome-chest";

/** The free crate for a finished tutorial part, as the app asks for it (Dec 27; core tutorial-crate.ts). */
export const TUTORIAL_CRATE_ID = "tutorial-crate";
const TUTORIAL_COPY = "tutorial:";
/** What its copy is stored as coming from (items.crate): the crate it was, marked, so the copy is never traded or forged and still says which. */
export const tutorialCopyCrate = (crate: string): string => `${TUTORIAL_COPY}${crate}`;
export const isTutorialCopyCrate = (crate: string | null | undefined): boolean => !!crate?.startsWith(TUTORIAL_COPY);
/** The crate itself, from what's stored. */
export const crateOfTutorialCopy = (stored: string): string => (isTutorialCopyCrate(stored) ? stored.slice(TUTORIAL_COPY.length) : stored);

/** Player-visible text (Eric's words where he gave them). */
export const WELCOME_TEXT = {
  name: "HunChess Welcome Crate",
  thanks: "Thank you for being an early tester!",
  notTradeable: "Not tradeable",
  earned: "You earned a Welcome Crate!",
  /** The first's notice (Nov 27: given on the first visit). */
  waiting: "A Welcome Crate is waiting in your inventory",
  /** Until WELCOME_GIFT.openLevel: on its row and page, beside the padlock. */
  locked: `Reach level ${WELCOME_GIFT.openLevel} to open`,
  /** The server's refusal of an open below WELCOME_GIFT.openLevel. */
  tooLow: `Reach level ${WELCOME_GIFT.openLevel} to open your Welcome Crate.`,
} as const;

/**
 * Whether a HunChess colorway is in the Welcome Crate: every one but an admins-first boss's ride's (Nov 23,
 * docs/decisions/2026-11-23-welcome-crate-admin-first.md: Eric's rule, a boss in the game for admins first is "met only by an admin
 * until Eric says go", and every player opens this crate). Its boss is the boss whose crate holds the ride (BOSS_CRATES), so each comes
 * back by itself when its boss leaves BOSS_ADMIN_FIRST. A ride in no boss's crate is always in. Holders keep theirs (the colorway stays
 * an item: admins own one of every item), and an opened crate answers its stored ride.
 */
export const welcomeRide = (d: ItemDef): boolean => !adminFirst({ id: BOSS_CRATES.find((c) => c.ride === d.hunchess)?.boss ?? "" });

/**
 * The crate, as a crate (so the Crates tab's page and opening draw it): every Welcome Crate ride's HunChess colorway (`welcomeRide`)
 * behind Fischer Random, the only thing on its strip, each ride as likely. Rolled with `rollWelcome`, never `rollCrate`'s colors and purity.
 */
export const WELCOME_CRATE: CrateDef = {
  id: WELCOME_CRATE_ID,
  name: WELCOME_TEXT.name,
  blurb: WELCOME_TEXT.thanks,
  look: "hunchess",
  strip: [{ tier: FISCHER, weight: 100 }],
  items: HUNCHESS_RIDES.filter(welcomeRide).map((d) => d.id),
  fischer: [{ tier: "mythic", weight: 100 }],
};

/**
 * The finish every HunChess ride is stored with: the colorway is the drawing's (gold and black), so its color is fixed (yellow paints
 * its colored parts gold; a two-color ride's second part midnight, black), and its blemish 0 (no purity is shown; nothing blotched).
 */
export const HUNCHESS_FINISH = { color: "yellow", color2: "midnight", blemish: 0 } as const;

/**
 * Opens a Welcome Crate: one ride from its list (WELCOME_CRATE.items), each as likely (two draws of `rng`: the ride, its seed), leaving
 * out `won` (the rides an earlier Welcome Crate gave: Eric, the second holds a different one; one no longer listed leaves out nothing)
 * while any other is left. The server's randomness only (server/welcome.ts).
 */
export function rollWelcome(rng: Rng, won: readonly string[] = []): CrateRoll {
  const left = WELCOME_CRATE.items.filter((d) => !won.includes(d));
  const list = left.length ? left : WELCOME_CRATE.items;
  const def = list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;
  const seed = Math.floor(rng() * 2 ** 31);
  return {
    fischer: true,
    def,
    color: HUNCHESS_FINISH.color,
    ...(itemDef(def)?.colors === 2 ? { color2: HUNCHESS_FINISH.color2 } : {}),
    blemish: HUNCHESS_FINISH.blemish,
    seed,
  };
}

/**
 * The finished games a Welcome Crate needs (Eric, Nov 27): none for the first (given on the account's first visit), its milestone for
 * the second (25). Each stays keyed by its milestone (5, 25).
 */
export const welcomeGamesNeeded = (milestone: number): number => (WELCOME_GIFT.firstOnVisit && milestone === WELCOME_GIFT.milestones[0] ? 0 : milestone);

/** The XP from which a Welcome Crate opens (WELCOME_GIFT.openLevel: level 5 is 4 levels of XP.perLevel). */
export const WELCOME_OPEN_XP = (WELCOME_GIFT.openLevel - 1) * XP.perLevel;
/** Whether an account with this XP may open a Welcome Crate (level WELCOME_GIFT.openLevel or more; the server's check is its own). */
export const welcomeOpens = (xp: number): boolean => levelOf(xp) >= WELCOME_GIFT.openLevel;

/** The next Welcome Crate milestone an account hasn't earned (5, then 25), or null once it has both. */
export const nextWelcomeMilestone = (earned: readonly number[]): number | null => WELCOME_GIFT.milestones.find((m) => !earned.includes(m)) ?? null;

/** Whether a crate id is the Welcome Crate's. */
export const isWelcomeCrate = (id: unknown) => id === WELCOME_CRATE_ID;

/**
 * Whether an item (by its def) or a crate (by its id) may be traded, given or listed. The Welcome Crate and its HunChess rides never
 * may (Eric, Nov 6: "Never tradeable"). Every path that moves an item between accounts or lists one for others asks this on the
 * server first, and refuses with `NOT_TRADEABLE` (there is no trading or listing yet, Nov 6: whatever comes must).
 */
export const tradeable = (defOrCrate: string | null | undefined): boolean => !!defOrCrate && !isHunchess(defOrCrate) && !isWelcomeCrate(defOrCrate) && defOrCrate !== WELCOME_CHEST_ID && !isTutorialCopyCrate(defOrCrate) && defOrCrate !== WEEKLY_CUP.chestCrate;

/** The refusal a trade or listing of one gets. */
export const NOT_TRADEABLE = "The Welcome Crate and its HunChess rides are not tradeable.";

/** Whether an item's purity is shown (never a HunChess ride's: Eric, "Purity isn't listed for these"). */
export const showsPurity = (def: string | null | undefined) => !isHunchess(def);
