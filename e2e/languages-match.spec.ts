import { modeRankSettings, rankView } from "@chessroyale/core";
import { expect, type Page } from "@playwright/test";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import { soloFromHome, test } from "./helpers.ts";
import { measureScreens, type Screen } from "./languages-guard.ts";

/** An end page is measured once its XP, RP and coins are counted (they land together, a moment after the page is drawn, and add no elements, so
 * the guard's three quiet looks could all come before them: Dec 28). */
const counted = (ready: string) => `body:has(.es-track-xp .es-gain.on) ${ready}`;

/** A still of a screen behind a game (packages/app/src/scenes.ts). Its words are all loaded first, so the live ones below check the loading. */
const scene = (id: string, name: string, ready: string, areas: readonly Area[]): Screen => ({ path: `/?scene=${id}`, name, ready, areas });

/** The time left, held still: its bar shrinks by the frame, so no two pages would measure the same. */
const heldTimer = (page: Page) => page.evaluate(() => document.getAnimations().forEach((a) => (a.effect as KeyframeEffect).target?.matches(".timer-fill") && (a.pause(), (a.currentTime = 0))));

/** The page opened again by a player with a 50 v 50 rank (a guest has none, and no RP number), its points and the line under them shown. */
const withCrowdRank = async (page: Page) => {
  const rank = rankView({ games: 40, ladder: 1005 }, modeRankSettings("crowd"));
  await page.route(/\/api\/me(\?|$)/, async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...((await res.json()) as object), crowdRank: { rank, games: 40, wins: 1, peak: rank } } });
  });
  await page.reload();
  await expect(page.locator('.es-spot[data-show="rp"] .es-parts').first()).toBeVisible({ timeout: 40_000 });
  await expect(page.locator(".es-rewards")).toHaveAttribute("data-es", "done", { timeout: 20_000 });
};

/** The languages guard (languages-guard.ts) on the match's screens (Dec 23). */
measureScreens([
  scene("duel-search", "1 v 1: searching", ".dv-wait-row", ["duel"]),
  scene("duel-vote", "1 v 1: the vote's result", ".dv-vote", ["duel", "match"]),
  scene("duel-win", "1 v 1: a win's end page", counted(".es-head"), ["results", "duel"]),
  scene("duel-loss", "1 v 1: a loss's end page", counted(".es-head"), ["results", "duel"]),
  scene("duel-unranked", "1 v 1: an unranked game's end page", counted(".es-head"), ["results", "duel"]),
  scene("duel-search-solved", "1 v 1: searching, a puzzle solved", ".dv-pz-solved", ["queue"]),
  scene("duel-search-offer", "1 v 1: the first search, puzzles offered", ".dv-pz-offer", ["duel", "queue"]),
  scene("autochess-search-offer", "Auto chess: the first search, puzzles offered", ".dv-pz-offer", ["autochess", "queue"]),
  scene("autochess-start", "Auto chess: a bot or a player", ".dv-wait-row", ["autochess"]),
  scene("autochess-waiting", "Auto chess: waiting for a friend", ".ac-start-with", ["autochess"]),
  scene("crowd-ranked", "50 v 50: a ranked end page", counted(".es-head"), ["results", "match"]),
  scene("crowd-resigned", "50 v 50: the end page after a resign", counted(".es-head"), ["results", "match"]),
  scene("crowd-away", "50 v 50: the end page, removed for being away", counted(".es-head"), ["results", "match"]),
  scene("squads", "Squads: the end page", counted(".es-head"), ["results", "squads"]),
  scene("squads-out", "Squads: knocked out", counted(".sq-out"), ["squads"]),
  { ...scene("crowd-vote", "50 v 50: the opening vote", ".vote-screen", ["vote", "crowd"]), open: heldTimer },
  { ...scene("crowd-limited", "50 v 50: the end page, the small matches' daily limit reached", counted(".es-head"), ["results", "match"]), open: withCrowdRank },
  scene("crowd-unscored", "50 v 50: the end page, some moves not checked", counted(".es-head"), ["results", "match"]),
  scene("crowd-cut-left", "50 v 50: the end page after a cut", counted(".es-head"), ["results", "match"]),
  scene("autochess-refused", "Auto chess: people resting", ".dv-wait-row", ["autochess"]),
  { path: "/autochess?intro=1", name: "Auto chess: a game with a bot", ready: ".ac-root", areas: ["autochess"], live: true },
  { path: "/?nolanding", name: "50 v 50: a game with bots", ready: ".fd-home", areas: ["match", "crowd", "vote"], open: soloFromHome, live: true },
]);

test("a solved puzzle's word is in the player's language (Dec 31: it was English in all six)", { tag: "@phone-only" }, async ({ page }) => {
  for (const [lang, word] of [["en", "Nice solve!"], ["es", "¡Muy bien!"], ["ru", "Верно!"]]) {
    await page.goto(`/?scene=duel-search-solved&lang=${lang}`);
    await expect(page.locator(".dv-pz-solved")).toHaveText(word!);
  }
});
