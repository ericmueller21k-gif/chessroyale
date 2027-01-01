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
  { id: "locker", name: "Inventory", path: "/shop", step: { page: "shop", tab: "locker" } },
  { id: "champions", name: "Shop: the Champions tab", path: "/shop", step: { page: "shop", tab: "champions" } },
  { id: "boss-pick", name: "Boss Battle: pick a boss", path: "/boss" },
  { id: "profile", name: "Your profile", path: "/profile" },
  { id: "public-profile", name: "Your public profile, as others see it", path: "/profile", step: { page: "profile", target: { you: true, public: true, name: "" } } },
  { id: "handbook", name: "Handbook", path: "/handbook" },
  { id: "soundtrack", name: "Soundtrack", path: "/soundtrack" },
  { id: "rush-start", name: "Rush: its start page, a deck kept", view: "rushStart" },
  { id: "rush-pieces", name: "Rush: its pieces, what each does and what stops it", view: "rushPieces" },
  { id: "rush-packs", name: "Rush: a pack's five cards turned (&shut: before the first tap; &best: the ten best; &all=0 to 8: every card in turn)", view: "rushPacks" },
  { id: "rush-deck", name: "Rush: My deck, 18 of 20 (&all: every card yours)", view: "rushDeck" },
  { id: "duel-search", name: "1 v 1: searching, a puzzle on its first move", view: "duelSearch" },
  { id: "duel-search-puzzle", name: "1 v 1: searching at 0:52, a puzzle mid-way", view: "duelSearchPuzzle" },
  { id: "duel-search-solved", name: "1 v 1: searching, a puzzle solved", view: "duelSearchSolved" },
  { id: "duel-search-hidden", name: "1 v 1: searching, puzzles hidden", view: "duelSearchHidden" },
  { id: "autochess-play", name: "Auto chess: a fight, 13 moves in (&all, &none: the pieces taken)", view: "autochessPlay" },
  { id: "duel-search-offer", name: "1 v 1: the first search, puzzles offered", view: "duelSearchOffer" },
  { id: "autochess-start", name: "Auto chess: a bot or a player", view: "autochessStart" },
  { id: "autochess-search", name: "Auto chess: searching", view: "autochessSearch" },
  { id: "autochess-search-offer", name: "Auto chess: the first search, puzzles offered", view: "autochessSearchOffer" },
  { id: "autochess-waiting", name: "Auto chess: waiting for a friend (the longest name)", view: "autochessWaiting" },
  { id: "autochess-declined", name: "Auto chess: a friend's invite came to nothing", view: "autochessDeclined" },
  { id: "autochess-found", name: "Auto chess: opponent found", view: "autochessFound" },
  { id: "autochess-refused", name: "Auto chess: people resting (its longest line)", view: "autochessRefused" },
  { id: "rush-champs", name: "Rush: picking your ten champions, 8 of 10", view: "rushChamps" },
  { id: "rush-live", name: "Rush: a battle, to play", view: "rushLive" },
  { id: "rush-battle", name: "Rush: mid-battle, 30 pieces on the board", view: "rushBattle" },
  { id: "rush-champ", name: "Rush: the champions' passives and ults, playing (&who= &power= &side= &square=)", view: "rushChamp" },
  { id: "rush-champs-live", name: "Rush: a battle with champions, to play", view: "rushChampsLive" },
  { id: "rush-champs-battle", name: "Rush: mid-battle with champions, Big Boy out and three cards lit", view: "rushChampsBattle" },
  { id: "rush-end", name: "Rush: the end, a win", view: "rushEnd" },
  { id: "duel-versus", name: "1 v 1: the versus moment (&focus: in Focus mode)", view: "duelVersus" },
  { id: "duel-search-checks", name: "1 v 1: searching, the extra checks' switch (experimental, a drawing)", view: "duelSearchChecks" },
  { id: "duel-search-checks-about", name: "1 v 1: what the extra checks are (experimental, a drawing)", view: "duelSearchChecksAbout" },
  { id: "duel-versus-checks", name: "1 v 1: the versus moment with extra checks (&off: nobody else had them on)", view: "duelVersusChecks" },
  { id: "duel-check-openings", name: "1 v 1: an extra check, live (three openings to play on, then fast moves)", view: "duelCheckOpenings" },
  { id: "duel-check-jump", name: "1 v 1: an extra check, live (the board jumps to earlier positions, then fast moves)", view: "duelCheckJump" },
  { id: "duel-check", name: "1 v 1: an extra check, live (the board goes back 4 moves, then fast moves)", view: "duelCheck" },
  { id: "duel-voting", name: "1 v 1: the vote open, both picks in (&focus: in Focus mode)", view: "duelVoting" },
  { id: "duel-play", name: "1 v 1: in play (&focus: in Focus mode)", view: "duelPlay" },
  { id: "duel-mid", name: "1 v 1: 13 moves in, pieces taken (&focus: in Focus mode; &offer: their draw offer; &long: the longest names; &all: every piece taken; &none: none yet)", view: "duelMid" },
  { id: "duel-vote", name: "1 v 1: the vote's result", view: "duelVote" },
  { id: "duel-countdown", name: "1 v 1: the countdown", view: "duelCountdown" },
  { id: "duel-reconnecting", name: "1 v 1: your socket dropped, your move waiting (Reconnecting…)", view: "duelReconnecting" },
  { id: "duel-etch-pop", name: "1 v 1: etchings pop in both strips (a capture each, theirs a round number)", view: "duelEtchPop" },
  { id: "duel-etch-tap", name: "1 v 1: their pawn tapped, their scoresheet's card", view: "duelEtchTap" },
  { id: "duel-etch-tap-full", name: "1 v 1: their pawn tapped, every slot full of etchings", view: "duelEtchTapFull" },
  { id: "duel-etch-pop-live", name: "1 v 1: scoresheet pops, live (2 s in; the frame budget's)", view: "duelEtchPopLive" },
  { id: "duel-win", name: "1 v 1: end page, a win (&mid, &all: a game with pieces taken)", view: "duelWin" },
  { id: "duel-loss", name: "1 v 1: end page, a loss", view: "duelLoss" },
  { id: "duel-division-up", name: "1 v 1: end page, a division up (Gold III to Gold II)", view: "duelDivisionUp" },
  { id: "duel-tier-up", name: "1 v 1: end page, a new tier (Gold I to Paragon V)", view: "duelTierUp" },
  { id: "duel-top-up", name: "1 v 1: end page, a new top tier (Radiant I to Pearlescent)", view: "duelTopUp" },
  { id: "duel-division-exact", name: "1 v 1: end page, exactly 80 RP (Gold II 57 +23 to Gold I 0)", view: "duelDivisionExact" },
  { id: "duel-tier-exact", name: "1 v 1: end page, exactly a tier's end (Gold I 57 +23 to Paragon V 0)", view: "duelTierExact" },
  { id: "duel-top-in", name: "1 v 1: end page, into a top tier (Radiant I 70 +20 to Transcendent 10)", view: "duelTopIn" },
  { id: "duel-top-out", name: "1 v 1: end page, out of a top tier (Transcendent 6 −21 to Radiant I 65)", view: "duelTopOut" },
  { id: "duel-division-down", name: "1 v 1: end page, a division lost (Gold II 10 −26 to Gold III 64)", view: "duelDivisionDown" },
  { id: "duel-unranked", name: "1 v 1: end page, an unranked game (the same pair's 4th today)", view: "duelUnranked" },
  { id: "boss-play", name: "Boss Battle: your move, 13 moves in (&boss=: whose; &his: his turn; &all, &none: the pieces taken)", view: "bossPlay" },
  { id: "raid-play", name: "Boss raid: your move, 13 moves in (the same)", view: "raidPlay" },
  { id: "tower-four", name: "Battle Tower: a party of four's move, 13 moves in (the same)", view: "towerFour" },
  { id: "two-boards", name: "Two boards: your move on both, 13 moves in (&boss=: whose; &all, &none: the pieces taken)", view: "twoBoards" },
  { id: "hidden-four", name: "Hidden Boss: phase 2, your move, 13 moves in (&all, &none: the pieces taken; &long: names of 16 letters)", view: "hiddenFour" },
  { id: "boss-win", name: "Boss Battle: end page, a win (&mid, &all: a game with pieces taken)", view: "bossWin" },
  { id: "boss-loss", name: "Boss Battle: end page, a loss", view: "bossLoss" },
  { id: "dungeon-win", name: "Holiday Dungeon: a minion beaten, its one button (Back to the dungeon)", view: "dungeonWin" },
  { id: "boss-win-stand", name: "Boss Battle: end page, a win with a Last Stand", view: "bossWinStand" },
  { id: "raid", name: "Boss raid: end page", view: "raid" },
  { id: "tower-floor", name: "Battle Tower: a floor won", view: "towerFloor" },
  { id: "tower-loss-dough", name: "Battle Tower: a floor lost, Don Dough in front", view: "towerLossDough" },
  { id: "tower-win-ginger", name: "Battle Tower: a floor won against Ginger", view: "towerWinGinger" },
  { id: "tower-party", name: "Battle Tower: a party's floor won, its chat with the longest message", view: "towerParty" },
  { id: "tower-climb-over", name: "Battle Tower: a climb over on floor 22 (its summary)", view: "towerClimbOver" },
  { id: "tower-climb-best", name: "Battle Tower: a climb over on floor 22, a new best", view: "towerClimbBest" },
  { id: "queue", name: "50 v 50: the queue, 38 of 100 in", view: "queue" },
  { id: "crowd-party", name: "50 v 50: your party, a friend in and one invited", view: "crowdParty" },
  { id: "crowd-vote", name: "50 v 50: the opening vote", view: "crowdVote" },
  { id: "crowd-play", name: "50 v 50: your pick, 13 moves in (&team=b: the other team's; &all: every piece taken; &none: none yet)", view: "crowdPlay" },
  { id: "crowd-cut", name: "50 v 50: a cut, you and three of your party's four friends through", view: "crowdCut" },
  { id: "crowd-ranked", name: "50 v 50: end page, ranked", view: "crowdRanked" },
  { id: "crowd-limited", name: "50 v 50: end page, the daily limit for small matches reached (&rp=0: nothing left of it)", view: "crowdLimited" },
  { id: "crowd-unranked", name: "50 v 50: end page, unranked", view: "crowdUnranked" },
  { id: "crowd-unscored", name: "50 v 50: end page, some moves couldn't be checked (pays as a solo game)", view: "crowdUnscored" },
  { id: "crowd-resigned", name: "50 v 50: end page, you resigned", view: "crowdResigned" },
  { id: "crowd-cut-left", name: "50 v 50: end page, you were cut and skipped to your result", view: "crowdCutLeft" },
  { id: "crowd-away", name: "50 v 50: end page, removed for being away", view: "crowdAway" },
  { id: "squads-relay", name: "Squads: Relay, your move, 13 moves in (&all, &none: the pieces taken)", view: "squadsRelay" },
  { id: "squads-pairs", name: "Squads: Pairs, your pick (the same)", view: "squadsPairs" },
  { id: "squads-final", name: "Squads: the final, your vote (the same)", view: "squadsFinal" },
  { id: "squads", name: "Squads: end page", view: "squads" },
  { id: "squads-out", name: "Squads: the knocked-out card", view: "squadsOut" },
  { id: "squads-party", name: "Squads: make or join a party", view: "squadsParty" },
  { id: "claw", name: "The claw machine's controls (no tokens yet)", view: "claw" },
  { id: "trial-ended", name: "A guest's trial has ended", view: "trialEnded" },
  { id: "pick-name", name: "A new Google account: pick your username", view: "pickName" },
  { id: "edit-name", name: "Edit name & icon: the one name change left", view: "editName" },
  { id: "edit-name-used", name: "Edit name & icon: the name change used", view: "editNameUsed" },
  { id: "loading", name: "Loading view: the Weekly Cup while it loads", view: "loadingCup" },
  { id: "trade", name: "Friend trade: the trade page", view: "trade" },
  { id: "trade-final", name: "Friend trade: Check your trade", view: "tradeFinal" },
  { id: "trade-gift", name: "Friend trade: a gift", view: "tradeGift" },
  { id: "trade-check", name: "Friend trade: the emailed check, asking", view: "tradeCheck" },
  { id: "trade-check-sent", name: "Friend trade: the emailed check, code sent", view: "tradeCheckSent" },
  { id: "trade-check-wrong", name: "Friend trade: the emailed check, a wrong code", view: "tradeCheckWrong" },
  { id: "trade-check-done", name: "Friend trade: the emailed check, done", view: "tradeCheckDone" },
  { id: "trade-why", name: "Friend trade: why an item waits, and what a friend needs", view: "tradeWhy" },
  { id: "friend-accepted", name: "Friends: your request accepted (the toast)", view: "friendAccepted" },
  { id: "forge-window", name: "Etching: the walrus's window", view: "forgeWindow" },
  { id: "forge-window-greyed", name: "Etching: the walrus's window, greyed (nothing to etch)", view: "forgeWindowGreyed" },
  { id: "forge-pick", name: "Etching: pick an item", view: "forgePick" },
  { id: "forge-none", name: "Etching: nothing to etch yet, the Forge Crate shut", view: "forgeNone" },
  { id: "forge-replace", name: "Etching: pick one to replace", view: "forgeReplace" },
  { id: "forge-replace-grand", name: "Etching: a Transcendent replaces one", view: "forgeReplaceGrand" },
  { id: "forge-anvil", name: "Etching: the walrus strikes the item", view: "forgeAnvil" },
  { id: "forge-anvil-live", name: "Etching: the walrus hammering, playing", view: "forgeAnvilLive" },
  { id: "forge-reveal", name: "Etching: the etching named (Gold)", view: "forgeReveal" },
  { id: "forge-reveal-grand", name: "Etching: the etching named (Transcendent)", view: "forgeRevealGrand" },
  { id: "scoresheet-card", name: "Scoresheets: an item card, 3 of 3", view: "scoresheetCard" },
  { id: "scoresheet-card-four", name: "Scoresheets: an item card, 4 of 3", view: "scoresheetCardFour" },
  { id: "scoresheet-end", name: "Etchings: the end page's line, the game's best count", view: "scoresheetEnd" },
  { id: "scoresheet-end-round", name: "Etchings: the end page's line, a round number reached (the longest name)", view: "scoresheetEndRound" },
  { id: "scoresheet-end-open", name: "Scoresheets: the end page's popup", view: "scoresheetEndOpen" },
  { id: "quests", name: "Daily quests: the card (two dailies and the weekly)", view: "quests" },
  { id: "forger-quest", name: "Item Forger: the quests card, 3 of 5", view: "forgerQuest" },
  { id: "forger-done", name: "Item Forger: Quest complete!", view: "forgerDone" },
  { id: "forge-crate-reveal", name: "Forge Crate: its reveal", view: "forgeCrateReveal" },
  { id: "bonus-opening", name: "Crate opening: a bonus item, playing (the longest names, an etching)", view: "bonusOpening" },
  { id: "free-crate", name: "Tutorials: a finished part's free crate, playing (its card, then its opening)", view: "freeCrate" },
  { id: "welcome-chest", name: "Welcome Chest: its page", view: "welcomeChest" },
  { id: "welcome-chest-reveal", name: "Welcome Chest: a reveal card", view: "welcomeChestReveal" },
  { id: "welcome-chest-opening", name: "Welcome Chest: its opening, playing (the chest on its beam, its cards, the champion)", view: "welcomeChestOpening" },
  { id: "bundle-bought", name: "Shop: the Crate + Key Bundle bought (its drop; `&crates=` its crates)", view: "bundleBought" },
  { id: "champion-open", name: "A champion opened, playing (`&champion-open=ninja:opal` which one)", view: "championOpen" },
  { id: "champion-open-pawn", name: "A champion opened: the big pawn", view: "championOpenPawn" },
  { id: "champion-open-lift", name: "A champion opened: the pawn lifted off him", view: "championOpenLift" },
  { id: "champion-open-end", name: "A champion opened: the end", view: "championOpenEnd" },
];

/** `?champion-open=<champion>:<color>` (a test switch) opens its scene, with or without `scene`. */
export const sceneAsked = (q: URLSearchParams): Scene | null => sceneOf(q.get("scene") ?? (q.has("champion-open") ? "champion-open" : null));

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
