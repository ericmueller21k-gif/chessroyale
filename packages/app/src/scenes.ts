import type { FrontView } from "./front-steps.ts";

/**
 * The scenes (Eric, Dec 13: "see every different screen size that we're offering for each different possible thing on a moment's notice";
 * docs/decisions/2026-12-13-sizes-page.md): every screen a helper or Eric checks at the key sizes, opened straight from its address with
 * `?scene=<id>`, with no game played, nothing written on the server and no real wallet, account or rank touched.
 *
 * A scene is one of two kinds:
 * - `path`: a page the app already opens by its address (home, the shop, your profile, the Handbook). The scene only takes you there, with
 *   the page's step (`step`, the shop's Locker tab) where its address alone doesn't say it.
 * - `view`: a screen behind a game (an end page, the 1 v 1's start), drawn by its own components with made-up props: the name of its
 *   drawing in scene-views.tsx (loaded only when a scene opens). A test switch: an admin's, or where the test switches are on
 *   (test-switches.ts); for anyone else the address opens the app as if it weren't there.
 *
 * The sizes page (/sizes, admins) and scripts/key-sizes.mjs (`--scene <id>`) both read this list. A new scene is one line here (and, for a
 * `view`, its drawing in scene-views.tsx).
 */
export interface Scene {
  id: string;
  /** Its name in the sizes page's picker. */
  name: string;
  path?: string;
  step?: FrontView;
  view?: string;
}

export const SCENES: readonly Scene[] = [
  { id: "home", name: "Home", path: "/?nolanding" },
  { id: "shop", name: "Shop", path: "/shop" },
  { id: "locker", name: "Locker", path: "/shop", step: { page: "shop", tab: "locker" } },
  { id: "boss-pick", name: "Boss Battle: pick a boss", path: "/boss" },
  { id: "profile", name: "Your profile", path: "/profile" },
  { id: "handbook", name: "Handbook", path: "/handbook" },
  { id: "duel-vote", name: "1 v 1: the vote's result", view: "duelVote" },
  { id: "duel-countdown", name: "1 v 1: the countdown", view: "duelCountdown" },
  { id: "duel-win", name: "1 v 1: end page, a win", view: "duelWin" },
  { id: "duel-loss", name: "1 v 1: end page, a loss", view: "duelLoss" },
  { id: "duel-division-up", name: "1 v 1: end page, a division up (Gold III to Gold II)", view: "duelDivisionUp" },
  { id: "duel-tier-up", name: "1 v 1: end page, a new tier (Gold I to Paragon V)", view: "duelTierUp" },
  { id: "duel-top-up", name: "1 v 1: end page, a new top tier (Radiant I to Pearlescent)", view: "duelTopUp" },
  { id: "boss-win", name: "Boss Battle: end page, a win", view: "bossWin" },
  { id: "boss-loss", name: "Boss Battle: end page, a loss", view: "bossLoss" },
  { id: "boss-win-stand", name: "Boss Battle: end page, a win with a Last Stand", view: "bossWinStand" },
  { id: "raid", name: "Boss raid: end page", view: "raid" },
  { id: "tower-floor", name: "Battle Tower: a floor won", view: "towerFloor" },
  { id: "crowd-ranked", name: "50 v 50: end page, ranked", view: "crowdRanked" },
  { id: "crowd-unranked", name: "50 v 50: end page, unranked", view: "crowdUnranked" },
  { id: "squads", name: "Squads: end page", view: "squads" },
  { id: "trial-ended", name: "A guest's trial has ended", view: "trialEnded" },
  { id: "trade", name: "Friend trade: the trade page", view: "trade" },
  { id: "trade-final", name: "Friend trade: Check your trade", view: "tradeFinal" },
  { id: "trade-gift", name: "Friend trade: a gift", view: "tradeGift" },
  // (MOCKUP ONLY, branch claude/scoresheet-mockup: Scoresheets. scoresheet-mock.tsx.)
  { id: "scoresheet-card", name: "Scoresheet mockup: the item card", view: "ssCard" },
  { id: "scoresheet-card-ride", name: "Scoresheet mockup: a rider's card", view: "ssCardRide" },
  { id: "scoresheet-locker", name: "Scoresheet mockup: the Locker", view: "ssLocker" },
  { id: "scoresheet-end", name: "Scoresheet mockup: the end page's row", view: "ssEnd" },
  { id: "scoresheet-shop", name: "Scoresheet mockup: the shop's card", view: "ssShop" },
  { id: "scoresheet-buy-stat", name: "Scoresheet mockup: buy, pick the stat", view: "ssBuyStat" },
  { id: "scoresheet-buy-copy", name: "Scoresheet mockup: buy, pick the item", view: "ssBuyCopy" },
  { id: "scoresheet-buy-confirm", name: "Scoresheet mockup: buy, confirm", view: "ssBuyConfirm" },
  { id: "scoresheet-buy-done", name: "Scoresheet mockup: buy, done", view: "ssBuyDone" },
  // (MOCKUP ONLY, branch claude/forge-mockup: the walrus's Forge and etchings. forge-mock.tsx.)
  { id: "forge-sword", name: "Forge mockup: the sword, the light building", view: "fgSword" },
  { id: "forge-swords-rook", name: "Forge mockup: sword design A, Rook's Guard", view: "fgSwordsRook" },
  { id: "forge-swords-knight", name: "Forge mockup: sword design B, Knight's Hilt", view: "fgSwordsKnight" },
  { id: "forge-swords-queen", name: "Forge mockup: sword design C, Checkered Blade", view: "fgSwordsQueen" },
  { id: "forge-swords-gold", name: "Forge mockup: the three sword designs in Gold", view: "fgSwordsGold" },
  { id: "forge-sword-gold", name: "Forge mockup: the sword, Gold", view: "fgSwordGold" },
  { id: "forge-sword-transcendent", name: "Forge mockup: the sword, Transcendent", view: "fgSwordTrans" },
  { id: "forge-pick", name: "Forge mockup: pick an item", view: "fgPick" },
  { id: "forge-replace", name: "Forge mockup: pick one to replace", view: "fgReplace" },
  { id: "forge-forging", name: "Forge mockup: the sword comes down", view: "fgForging" },
  { id: "forge-reveal", name: "Forge mockup: the etching named (Platinum)", view: "fgReveal" },
  { id: "forge-reveal-gold", name: "Forge mockup: the etching named (Gold)", view: "fgRevealGold" },
  { id: "forge-reveal-grand", name: "Forge mockup: the etching named (Transcendent)", view: "fgRevealGrand" },
  { id: "forge-card", name: "Forge mockup: an item card, 3 of 3", view: "fgCard" },
  { id: "forge-card-four", name: "Forge mockup: an item card, 4 of 3", view: "fgCardFour" },
  { id: "forge-end", name: "Forge mockup: the end page's line", view: "fgEnd" },
  { id: "forge-end-open", name: "Forge mockup: the end page's popup", view: "fgEndOpen" },
  { id: "forge-duel-pop", name: "Forge mockup: the 1 v 1's pop", view: "fgDuelPop" },
  { id: "forge-duel-tap", name: "Forge mockup: a pawn's tap in a 1 v 1", view: "fgDuelTap" },
  { id: "forge-first-quest", name: "Forge mockup: the Item Forger quest among the dailies, 3 of 5", view: "fgFirst" },
  { id: "forge-first-done", name: "Forge mockup: the Item Forger quest's rewards", view: "fgFirstDone" },
  { id: "forge-starter-crate", name: "Forge mockup: the Forge Crate's reveal", view: "fgStarter" },
];

export const sceneOf = (id: string | null | undefined): Scene | null => SCENES.find((s) => s.id === id) ?? null;

/**
 * A path scene's address: its own path, with the address's other query kept (a frame's `device`, `theme`, `debug`) and `scene` taken
 * out. ("?nolanding", as it's written, not "?nolanding=".)
 */
export function scenePath(s: Scene, search: string): string {
  const [path, own = ""] = (s.path ?? "/").split("?");
  const q = new URLSearchParams(own);
  for (const [k, v] of new URLSearchParams(search)) if (k !== "scene" && !q.has(k)) q.set(k, v);
  return `${path}${q.size ? `?${q}`.replace(/=(?=&|$)/g, "") : ""}`;
}
