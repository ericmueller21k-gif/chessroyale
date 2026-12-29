# Ready patch: the languages guard waits for an end page's XP count

**Status:** waits for Eric. It changes the `ready` of 17 entries in the languages guard's screen lists. `languages-guard.ts` isn't touched.
On no work branch; made and tested on main 2e9ba4b7, Dec 28.

## What goes wrong

An end page is drawn first, and its "+65 XP" and the filled bar come a moment later. (RP and coins come in the same step, `finish` in
`EndScreen.tsx`.) The spots for them are already in the page, so the element count doesn't change. The guard waits for three looks with
the same count, and on a stalled machine all three can come before the numbers. That page then lacks two visible elements English has
(`.es-gain`, `.es-fill`), and the test fails with "the same elements as English".

Seen once: "a dungeon minion beaten", Russian, desktop, in a full run in a cloud session (Dec 28). It passed when run again. Not seen on
GitHub so far.

**Dec 29: seen on GitHub, main c1ec7dad (#1887's merge), red.** "1 v 1: a loss's end page" failed twice (fr, laptop, then fr, small phone) and
"a win's end page" once (es, tablet). The machine wasn't slow. The numbers wait for `/api/quests` (`ready` in `EndScreen.tsx`, at most
`questWaitMs` 4 s); it usually answers in about 0.1 s, and in the failed retry it hadn't after 0.7 s (the trace). Forced: that answer held 2 s
in French, five end pages at two sizes: today's test 5 of 5 fail with this very error, the patched one 5 of 5 pass. The patch applies on 3c6195ac.

## The forced case

Each of the 17 end pages in English, on a phone and on a desktop (34 pages), three at a time, with the CPU slowed 8 times (CDP
`Emulation.setCPUThrottlingRate`, rate 8) and reduced motion on. The first look right after `ready`:

| `ready` | Pages looked at before their XP was there |
| --- | --- |
| today's | 19 of 34 (the numbers came 0.1 to 1 s after `ready`) |
| the patch's | 0 of 34 |

This shows the gap, not the red itself: for a red, all three looks (300 ms apart) have to fall in it, which takes a stall.

With the patch, the 17 screens pass in the real guard: five languages, every key size, GitHub's letters, no retries (10 min).

## The selectors

`body:has(.es-track-xp .es-gain.on)` in front of the `ready` each entry has now. Only the XP row is asked for, as an unranked 1 v 1's RP
row never gets a number.

| Spec | Scenes | `ready` after the patch |
| --- | --- | --- |
| `languages-match.spec.ts` (9) | duel-win, duel-loss, duel-unranked, crowd-ranked, crowd-resigned, crowd-away, crowd-unscored, crowd-cut-left, squads | `body:has(.es-track-xp .es-gain.on) .es-head` |
| `languages-coins.spec.ts` (1) | scoresheet-end-open | `body:has(.es-track-xp .es-gain.on) .ss-pop` |
| `languages-places.spec.ts` (4) | boss-win-stand, boss-loss, raid&chat, dungeon-win | `body:has(.es-track-xp .es-gain.on) .boss-results .results-top` |
| `languages-places.spec.ts` (3) | tower-loss-dough, tower-floor, tower-climb-over | `body:has(.es-track-xp .es-gain.on) .tw-result` |

`languages.spec.ts` and `languages-shop.spec.ts` have no end page.

## Also seen, not in the patch

On "a boss battle lost" the boss's speech bubble and his attack come and go in the first 4 s or so, and those do add and remove elements. In
theory two languages could be measured on either side of that. It hasn't failed a run that I know of, and I haven't tried to force it.

## The patch

Save the block below as a file and `git apply` it on main.

```diff
diff --git a/e2e/languages-coins.spec.ts b/e2e/languages-coins.spec.ts
index 967239c90..84ad5333a 100644
--- a/e2e/languages-coins.spec.ts
+++ b/e2e/languages-coins.spec.ts
@@ -2,6 +2,10 @@ import type { Page } from "@playwright/test";
 import type { Area } from "../packages/app/src/i18n/areas.ts";
 import { measureScreens, type Screen } from "./languages-guard.ts";
 
+/** An end page is measured once its XP, RP and coins are counted (they land together, a moment after the page is drawn, and add no elements, so
+ * the guard's three quiet looks could all come before them: Dec 28). */
+const counted = (ready: string) => `body:has(.es-track-xp .es-gain.on) ${ready}`;
+
 /** The languages guard (languages-guard.ts) on the coins' pop-ups, trades and the Forge. */
 const shop = (name: string, areas: readonly Area[], open?: Screen["open"]): Screen => ({ path: "/shop", ready: ".shop-cards", name, areas, open });
 /** A screen behind a game or another player, straight from its scene (packages/app/src/scenes.ts). */
@@ -75,6 +79,6 @@ measureScreens([
   scene("forge-pick", "the Forge: pick an item", ".fg-pick-grid", ["scoresheets"]),
   scene("forge-replace", "the Forge: pick one to replace", ".fg-replace", ["scoresheets"]),
   scene("forge-reveal", "the Forge: the etching named", ".fg-reveal", ["scoresheets"]),
-  scene("scoresheet-end-open", "the end page's scoresheets", ".ss-pop", ["scoresheets"]),
+  scene("scoresheet-end-open", "the end page's scoresheets", counted(".ss-pop"), ["scoresheets"]),
   scene("forger-done", "Item Forger, done", ".fg-first-done", ["scoresheets"]),
 ]);
diff --git a/e2e/languages-match.spec.ts b/e2e/languages-match.spec.ts
index 22e1df1ff..78aa86687 100644
--- a/e2e/languages-match.spec.ts
+++ b/e2e/languages-match.spec.ts
@@ -3,6 +3,10 @@ import type { Area } from "../packages/app/src/i18n/areas.ts";
 import { soloFromHome } from "./helpers.ts";
 import { measureScreens, type Screen } from "./languages-guard.ts";
 
+/** An end page is measured once its XP, RP and coins are counted (they land together, a moment after the page is drawn, and add no elements, so
+ * the guard's three quiet looks could all come before them: Dec 28). */
+const counted = (ready: string) => `body:has(.es-track-xp .es-gain.on) ${ready}`;
+
 /** A still of a screen behind a game (packages/app/src/scenes.ts). Its words are all loaded first, so the live ones below check the loading. */
 const scene = (id: string, name: string, ready: string, areas: readonly Area[]): Screen => ({ path: `/?scene=${id}`, name, ready, areas });
 
@@ -13,19 +17,19 @@ const heldTimer = (page: Page) => page.evaluate(() => document.getAnimations().f
 measureScreens([
   scene("duel-search", "1 v 1: searching", ".dv-wait-row", ["duel"]),
   scene("duel-vote", "1 v 1: the vote's result", ".dv-vote", ["duel", "match"]),
-  scene("duel-win", "1 v 1: a win's end page", ".es-head", ["results", "duel"]),
-  scene("duel-loss", "1 v 1: a loss's end page", ".es-head", ["results", "duel"]),
-  scene("duel-unranked", "1 v 1: an unranked game's end page", ".es-head", ["results", "duel"]),
+  scene("duel-win", "1 v 1: a win's end page", counted(".es-head"), ["results", "duel"]),
+  scene("duel-loss", "1 v 1: a loss's end page", counted(".es-head"), ["results", "duel"]),
+  scene("duel-unranked", "1 v 1: an unranked game's end page", counted(".es-head"), ["results", "duel"]),
   scene("autochess-start", "Auto chess: a bot or a player", ".dv-wait-row", ["autochess"]),
   scene("autochess-waiting", "Auto chess: waiting for a friend", ".ac-start-with", ["autochess"]),
-  scene("crowd-ranked", "50 v 50: a ranked end page", ".es-head", ["results", "match"]),
-  scene("crowd-resigned", "50 v 50: the end page after a resign", ".es-head", ["results", "match"]),
-  scene("crowd-away", "50 v 50: the end page, removed for being away", ".es-head", ["results", "match"]),
-  scene("squads", "Squads: the end page", ".es-head", ["results", "squads"]),
+  scene("crowd-ranked", "50 v 50: a ranked end page", counted(".es-head"), ["results", "match"]),
+  scene("crowd-resigned", "50 v 50: the end page after a resign", counted(".es-head"), ["results", "match"]),
+  scene("crowd-away", "50 v 50: the end page, removed for being away", counted(".es-head"), ["results", "match"]),
+  scene("squads", "Squads: the end page", counted(".es-head"), ["results", "squads"]),
   scene("squads-out", "Squads: knocked out", ".sq-out", ["squads"]),
   { ...scene("crowd-vote", "50 v 50: the opening vote", ".vote-screen", ["vote", "crowd"]), open: heldTimer },
-  scene("crowd-unscored", "50 v 50: the end page, some moves not checked", ".es-head", ["results", "match"]),
-  scene("crowd-cut-left", "50 v 50: the end page after a cut", ".es-head", ["results", "match"]),
+  scene("crowd-unscored", "50 v 50: the end page, some moves not checked", counted(".es-head"), ["results", "match"]),
+  scene("crowd-cut-left", "50 v 50: the end page after a cut", counted(".es-head"), ["results", "match"]),
   scene("autochess-refused", "Auto chess: people resting", ".dv-wait-row", ["autochess"]),
   { path: "/autochess?intro=1", name: "Auto chess: a game with a bot", ready: ".ac-root", areas: ["autochess"], live: true },
   { path: "/?nolanding", name: "50 v 50: a game with bots", ready: ".fd-home", areas: ["match", "crowd", "vote"], open: soloFromHome, live: true },
diff --git a/e2e/languages-places.spec.ts b/e2e/languages-places.spec.ts
index 97824fa63..763234532 100644
--- a/e2e/languages-places.spec.ts
+++ b/e2e/languages-places.spec.ts
@@ -1,6 +1,10 @@
 import type { Page } from "@playwright/test";
 import { measureScreens } from "./languages-guard.ts";
 
+/** An end page is measured once its XP, RP and coins are counted (they land together, a moment after the page is drawn, and add no elements, so
+ * the guard's three quiet looks could all come before them: Dec 28). */
+const counted = (ready: string) => `body:has(.es-track-xp .es-gain.on) ${ready}`;
+
 /** No more frames once the map is drawn: only the words around it are measured, and on a machine with no graphics chip three maps drawing at
  * once kept each page so busy that a look at it took up to 11 s, so three quiet ones in a row didn't fit their 15 s (Dec 28). */
 const drawn = (page: Page) => page.evaluate(() => void (window.requestAnimationFrame = () => 0));
@@ -10,12 +14,12 @@ const drawn = (page: Page) => page.evaluate(() => void (window.requestAnimationF
 measureScreens([
   { path: "/town", name: "Chess Town", ready: 'canvas[data-ready="1"]', open: drawn, areas: ["town"] },
   { path: "/dungeon-tokens", name: "the dungeon's floor", ready: "body:not(:has(.page-loading)) .dt-view:not(:has(.dt-loading))", open: drawn, areas: ["dungeon"] },
-  { path: "/?scene=boss-win-stand", name: "a boss battle won", ready: ".boss-results .results-top", areas: ["boss", "results"] },
-  { path: "/?scene=boss-loss", name: "a boss battle lost", ready: ".boss-results .results-top", areas: ["boss", "results"] },
-  { path: "/?scene=raid&chat", name: "a raid's end page, its chat", ready: ".boss-results .results-top", areas: ["boss", "results", "chat"] },
-  { path: "/?scene=dungeon-win", name: "a dungeon minion beaten", ready: ".boss-results .results-top", areas: ["dungeon", "boss", "results"] },
-  { path: "/?scene=tower-loss-dough", name: "a tower floor lost", ready: ".tw-result", areas: ["tower", "results"] },
+  { path: "/?scene=boss-win-stand", name: "a boss battle won", ready: counted(".boss-results .results-top"), areas: ["boss", "results"] },
+  { path: "/?scene=boss-loss", name: "a boss battle lost", ready: counted(".boss-results .results-top"), areas: ["boss", "results"] },
+  { path: "/?scene=raid&chat", name: "a raid's end page, its chat", ready: counted(".boss-results .results-top"), areas: ["boss", "results", "chat"] },
+  { path: "/?scene=dungeon-win", name: "a dungeon minion beaten", ready: counted(".boss-results .results-top"), areas: ["dungeon", "boss", "results"] },
+  { path: "/?scene=tower-loss-dough", name: "a tower floor lost", ready: counted(".tw-result"), areas: ["tower", "results"] },
   { path: "/?scene=claw", name: "the claw machine", ready: ".claw-machine", areas: ["claw"] },
-  { path: "/?scene=tower-floor", name: "a tower floor won", ready: ".tw-result", areas: ["tower", "results"] },
-  { path: "/?scene=tower-climb-over", name: "a climb over", ready: ".tw-result", areas: ["tower", "results"] },
+  { path: "/?scene=tower-floor", name: "a tower floor won", ready: counted(".tw-result"), areas: ["tower", "results"] },
+  { path: "/?scene=tower-climb-over", name: "a climb over", ready: counted(".tw-result"), areas: ["tower", "results"] },
 ]);
```
