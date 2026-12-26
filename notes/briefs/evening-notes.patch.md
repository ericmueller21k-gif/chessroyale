From 01a365dbf05e6c083b4196f2d8d401ed1d11355a Mon Sep 17 00:00:00 2001
From: Claude <noreply@anthropic.com>
Date: Sat, 26 Dec 2026 20:15:11 +0000
Subject: [PATCH 1/5] Squads' little boards stop overlapping; the 1 v 1
 tutorial's vote lands in the middle; "your champion"

Claude-Session: https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
---
 docs/areas/battle-tower.md                    |  2 +-
 docs/areas/god-king.md                        |  2 +-
 docs/areas/squads.md                          |  7 +-
 ...6-12-26-tutorial-notes-words-and-boards.md | 13 +++
 e2e/battle-tower.spec.ts                      |  2 +-
 packages/app/src/board-size.css               |  4 +-
 packages/app/src/components/SquadsParts.tsx   | 29 +++---
 packages/app/src/components/TowerItemChip.tsx |  5 +-
 packages/app/src/handbook/content.ts          | 14 +--
 packages/app/src/i18n/boss/en.json            | 10 +--
 packages/app/src/i18n/tower/en.json           |  8 +-
 packages/app/src/power-words.ts               |  2 +-
 packages/app/src/refused.ts                   |  5 +-
 packages/app/src/screens/Crowd.tsx            |  8 +-
 packages/app/src/screens/Home.tsx             |  3 +-
 packages/app/src/styles.css                   | 90 +++++++++----------
 packages/app/src/tower-words.ts               |  5 +-
 packages/app/src/town/TowerShop.tsx           |  4 +-
 packages/app/src/town/seal-lines.ts           | 10 +--
 packages/app/src/tutorial/duel/demo.ts        |  4 +-
 packages/app/src/tutorial/duel/steps.ts       |  4 +-
 packages/app/src/tutorial/duel/words/en.json  |  4 +-
 packages/app/src/tutorial/tower/steps.ts      |  3 +-
 packages/app/src/tutorial/tower/words/en.json |  2 +-
 packages/app/test/boss-told.test.ts           |  2 +-
 packages/app/test/champion-words.test.ts      | 42 ++++-----
 packages/app/test/champions.test.ts           | 18 ++--
 packages/app/test/refused.test.ts             |  2 +-
 packages/app/test/tutorial-duel.test.ts       |  2 +-
 packages/core/src/settings.ts                 |  4 +-
 30 files changed, 158 insertions(+), 152 deletions(-)
 create mode 100644 docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md

diff --git a/docs/areas/battle-tower.md b/docs/areas/battle-tower.md
index 38c7be549..3a8075c80 100644
--- a/docs/areas/battle-tower.md
+++ b/docs/areas/battle-tower.md
@@ -596,7 +596,7 @@ Calls: [2026-12-07-tower-shop-v2-crystal.md](../decisions/2026-12-07-tower-shop-
   count it caught); the boss's line from the shared reaction lines (none of them another speaker's); the
   top line's chip ("Dice Block · Roll from the God King", lit "Rolled"). Test switch `?dice=FACE|MOVE` (TEST_SWITCHES): that face or move
   whenever it can land.
-- **The seal's hint:** after the first Dice Block bought in a run, "Tap your king in a match to use it." in his bubble, once a run (server
+- **The seal's hint:** after the first Dice Block bought in a run, "Tap your champion in a match to use it." in his bubble, once a run (server
   `tower-shop.ts` `sealHint`, `tower_shop.hinted_run`).
 - Checks: core and chess `tower-dice.test.ts` (chess: the sweep against every tower boss with his powers live and floors of three, the kit's
   checks on every position and nothing hidden or tracked touched; B1's case, M2's and m1's; the switch once a turn, and a roll's ask its own,
diff --git a/docs/areas/god-king.md b/docs/areas/god-king.md
index 13207007b..9de0a4aef 100644
--- a/docs/areas/god-king.md
+++ b/docs/areas/god-king.md
@@ -26,7 +26,7 @@ Lane: `god-king`. The bosses' own rules and art are on [bosses.md](bosses.md).
   **A silly champion** (`line: "silly"`; [2026-12-21-silly-subtitles.md](../decisions/2026-12-21-silly-subtitles.md)) never speaks English, unless he `talks` (the Bunny: his own lines, never a subtitle; `onlyNoise`). A line that teaches (`TEACHING` in `godKing.ts`; all of them: `TEACHING_LINES` in `power-tips.ts`)
   is one of his noises (16 characters or fewer) with the God King's words as a subtitle (`kingWords`, `.speech-sub`), made smaller a step at a time to stay inside the box of the God King's longest line, down to the words alone (`SpeechBox`'s `tight`).
   Every champion's words but the God King's are placed by all his head reaches in his idle (`headReach`). Guards: `test/silly-champions.test.ts`, `e2e/silly-fit.spec.ts` (every teaching line, size and mode).
-  **A text about the champion in play** takes the name and pronoun from `champion-on.ts` (`TheChampion()`, `theChampion()`, `championWords()`, `championText()`), never "He" or "The God King" written out; `test/champion-words.test.ts`. In the dock's status box a name that doesn't fit gives way to "He" or "She" (`Long` / `Short`, `components/DockWords.tsx`).
+  **A text about the champion in play** takes the name and pronoun from `champion-on.ts` (`TheChampion()`, `theChampion()`, `championWords()`, `championText()`), never "He" or "The God King" written out (since Dec 26 a line that means whichever champion you have says "your champion"; the name stays in their own Last Stand, banner and labels); `test/champion-words.test.ts`. In the dock's status box a name that doesn't fit gives way to "He" or "She" (`Long` / `Short`, `components/DockWords.tsx`).
   **What a boss calls him** ([2026-12-22-champion-words.md](../decisions/2026-12-22-champion-words.md)): in the Last Stand only the God King is "king", and only he and a champion with `majesty` (the God Queen) "majesty". `pickLine` (boss-beats.ts) leaves out a boss's other `kingAttack` lines; one left with fewer than three adds his `championAttack`. The Hidden Boss's lines about his helper go through `hisHelper` (champion-on.ts); all his lines are whole in his bar, three smaller rows if need be (`recluse.spec.ts`). Test: `champion-boss-words.test.ts`.
   Every champion stands in the shop's Champions tab ([shop.md](shop.md)): `playChampion(id, name)` (sound.ts) plays one's sounds whoever is on.
   **His own effects** (Dec 21): `fx` in his row, from `characters/<id>-fx.tsx`: `move` for Play move and `strike` for each of its three hits, drawn in the time, the reach and
diff --git a/docs/areas/squads.md b/docs/areas/squads.md
index 4d6f2c18c..b8d236587 100644
--- a/docs/areas/squads.md
+++ b/docs/areas/squads.md
@@ -595,7 +595,7 @@ door's look; every class is `sq-`.
   In that narrow panel the bracket is three equal columns, its cards 11 px, and in the standings' column a Mercenary row is 12 px (who it plays
   11), so nothing in them is cut (Dec 22; `e2e/squads-mercenary.spec.ts`, "who each squad plays…").
 - **A match** (`screens/SquadsMatch.tsx`): the score and round on top, the strip, every board in the lobby as tiny
-  boards (`TinyBoard`, match by match, your squad's ringed, YOU on your board and NEXT on the next board you'll move on (Relay skips a finished one, as the quick jump does: Nov 18); tappable only once
+  boards (`TinyBoard`, match by match, your squad's on a gold tint, YOU on your board and NEXT on the next board you'll move on (Relay skips a finished one, as the quick jump does: Nov 18); tappable only once
   you've moved or locked in: one opens full size with "Back to my board"; a new half that asks something of you brings
   you back), your board full size with « » through its moves (from its own start), and under it both squads' clocks
   with the free seconds counting down between them. The timer bar over the board is your move's deadline (no ticks).
@@ -623,8 +623,9 @@ door's look; every class is `sq-`.
     and nothing else (each pawn memoized), never the whole screen; a clock tick or a move doesn't redraw them.
   - **Relay:** your move shows on your board at once and stays (no snap-back); "Moved · waiting for the half to end".
   - **Relay's match screen** (Eric, Nov 5; docs/decisions/2026-11-05-squads-three-boards.md):
-    - **The tiny boards**: each match's 3 side by side, centered. A finished board isn't grayed: a border and a check
-      mark in the winning squad's color (`wonBy`, `.sq-done`); a drawn one a neutral border and "½".
+    - **The tiny boards**: each match's 3 side by side, centered. A finished board isn't grayed: its border and foot in the winning squad's
+      color with a check mark (`wonBy`, `.sq-done`); a drawn one neutral with "½". Every mark (YOU, NEXT, the check) sits in the board's own foot
+      (`.sq-foot`), never over its squares or a neighbor (Dec 26).
     - **The top line**: the test-only "Next round" a tiny icon hard left (admins and test lobbies), and on a phone (every
       format since Dec 17, so it never pushes Lock in down) Cheat lines a tiny icon beside it (grayed when there's nothing to choose; its lines the arrows on the board).
     - **Under the board** only the move arrows (with the clocks' line) and **the turn order** (`TurnOrderBox`,
diff --git a/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md b/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md
new file mode 100644
index 000000000..e5d033bfc
--- /dev/null
+++ b/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md
@@ -0,0 +1,13 @@
+# The little Squads boards, the 1 v 1 tutorial's vote, "your champion" (Dec 26, 2026)
+
+Eric, playing the tutorials:
+
+- **The little boards:** "These boards look really ugly too, these little ones. Look at all the overlapping." The boards stood 3 px apart while
+  their frame, ring, check and YOU were drawn outside each one. Real Squads had it too. Each board now holds its own frame and a foot for its
+  marks. The winner's color and the check stay (Nov 5). Your match has a gold tint in place of its ring. The strip is about 24 px taller in
+  Relay on a phone, taken from the turn order's list, which scrolls. The big board keeps its size.
+- **The vote:** "it still gave blitz. So that seems really wrong." You picked Blitz, they picked Rapid, and the rule gives Blitz 5+3, which looks
+  as if your pick had won. Now you pick Rapid, they pick Bullet, and it lands on Blitz 3+2. The rule is unchanged.
+- **The champion:** "replace the God King, like, as a default to just say your champion ... there's maybe a few spots we want to keep the actual
+  name." Lines about whichever champion you have say "your champion": the tower tutorial, the tower's items and shop, the dock, the refusal and
+  the Handbook. The name stays on the champion's banner, bubble, Last Stand and labels, in the Shop, and on items named after the God King.
diff --git a/e2e/battle-tower.spec.ts b/e2e/battle-tower.spec.ts
index c0da68ac2..cc4d8f0c0 100644
--- a/e2e/battle-tower.spec.ts
+++ b/e2e/battle-tower.spec.ts
@@ -1245,7 +1245,7 @@ test("the Dice Block (Dec 6): carried into a floor, rolled from the God King's m
   await floorThenMatch(page, 1, 1);
   const chip = page.locator(".tw-strip .ti-chip");
   await expect(chip).toHaveAttribute("data-tower-item", "dice-block");
-  await expect(chip).toHaveAttribute("aria-label", "Dice Block: Roll from the God King");
+  await expect(chip).toHaveAttribute("aria-label", "Dice Block: Roll from your champion");
   await expect(chip).toHaveAttribute("data-landed", "0");
   const before = (await fen(page))!;
   await king.click();
diff --git a/packages/app/src/board-size.css b/packages/app/src/board-size.css
index 857533da6..cfd7da85a 100644
--- a/packages/app/src/board-size.css
+++ b/packages/app/src/board-size.css
@@ -753,11 +753,11 @@
     grid-column: 2;
     grid-row: 2;
     align-self: start;
-    --tb: calc((var(--side-w) - 32px) / 4);
+    --tb: calc((var(--side-w) - 36px) / 4);
   }
   /* (A Relay's twelve: two matches of three a row.) */
   .screen.game.sq-game > .sq-boards:is(.n9, .n10, .n11, .n12, .n13, .n14, .n15, .n16) {
-    --tb: calc((var(--side-w) - 36px) / 6);
+    --tb: calc((var(--side-w) - 46px) / 6);
   }
   .screen.game.sq-game > .sq-panel {
     grid-column: 2;
diff --git a/packages/app/src/components/SquadsParts.tsx b/packages/app/src/components/SquadsParts.tsx
index aeb3f66a6..c06a32cf1 100644
--- a/packages/app/src/components/SquadsParts.tsx
+++ b/packages/app/src/components/SquadsParts.tsx
@@ -266,19 +266,22 @@ const SquadTiny = memo(
   const body = (
     <>
       <TinyBoard fen={fen} lastMove={lastMove} />
-      {won === "draw" ? (
-        <span class="sq-done draw" aria-hidden="true">
-          ½
-        </span>
-      ) : won ? (
-        <span class="sq-done" aria-hidden="true">
-          <svg viewBox="0 0 16 16" width="14" height="14">
-            <path d="M3.2 8.4l3 3 6.6-7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
-          </svg>
-        </span>
-      ) : null}
-      {you && <span class="sq-mark you">{t("squads.youCaps")}</span>}
-      {!you && next && <span class="sq-mark next">{t("squads.nextCaps")}</span>}
+      {/* (Its marks stand in a line of their own under it, always there: nothing lies on the board or on the one beside it.) */}
+      <span class="sq-foot">
+        {you && <span class="sq-mark you">{t("squads.youCaps")}</span>}
+        {!you && next && <span class="sq-mark next">{t("squads.nextCaps")}</span>}
+        {won === "draw" ? (
+          <span class="sq-done draw" aria-hidden="true">
+            ½
+          </span>
+        ) : won ? (
+          <span class="sq-done" aria-hidden="true">
+            <svg viewBox="0 0 16 16" width="9" height="9">
+              <path d="M2.6 8.6l3.4 3.4 7.4-8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
+            </svg>
+          </span>
+        ) : null}
+      </span>
     </>
   );
   const cls = `sq-tiny${on ? " on" : ""}${over ? " over" : ""}${you ? " is-you" : ""}${won ? (won === "draw" ? " is-draw" : " is-won") : ""}`;
diff --git a/packages/app/src/components/TowerItemChip.tsx b/packages/app/src/components/TowerItemChip.tsx
index ded9ec005..53dc17f7c 100644
--- a/packages/app/src/components/TowerItemChip.tsx
+++ b/packages/app/src/components/TowerItemChip.tsx
@@ -1,4 +1,3 @@
-import { theChampion } from "../champion-on.ts";
 import { useEffect, useState } from "preact/hooks";
 import { ITEM_BEATS, landedAll } from "@chessroyale/chess";
 import { DICE_ITEM, PIECE_ITEMS, isKingItem, isPieceItem, isTowerItem, towerItem, type KingItemId, type TowerItemId } from "@chessroyale/core";
@@ -26,9 +25,9 @@ export function landsAt(boss: BossView, phase: GameView["phase"], landed: { at:
 }
 
 /** The Dice Block's chip until it's rolled: where you roll it. */
-const diceWait = () => t("tower.rollFrom", { champion: theChampion() });
+const diceWait = () => t("tower.rollFrom");
 /** A menu item's chip until it's used (v2, Dec 7): where you use it. */
-const useWait = () => t("tower.useFrom", { champion: theChampion() });
+const useWait = () => t("tower.useFrom");
 
 /** A row of the God King's menu under "Your items" (BossDock CommandMenu): the Dice Block's Roll, live on your turn, or an item's state. */
 export interface ItemRow {
diff --git a/packages/app/src/handbook/content.ts b/packages/app/src/handbook/content.ts
index 78774083e..1091c819f 100644
--- a/packages/app/src/handbook/content.ts
+++ b/packages/app/src/handbook/content.ts
@@ -395,7 +395,7 @@ This section is the ${C.name}'s official rules. Along with everything above:
   };
 }
 
-/** Bosses: Boss Battle, powers and the rage meter, the God King, each boss's powers in the boss menu's own words, Chess Town. */
+/** Bosses: Boss Battle, powers and the rage meter, your champion, each boss's powers in the boss menu's own words, Chess Town. */
 /** The quiet around a boss's ultimate, in a player's words (BOSS_POWERS.ultQuiet): a line of the Powers list, or none when it's off. */
 function quietLine(q: UltQuietSettings): string {
   if (!q.on) return "";
@@ -421,11 +421,11 @@ function bosses(src: HandbookSources): HandbookSection {
 - Each boss uses a passive power every few turns, and its ultimate when its rage meter fills. The meter fills faster when the boss loses pieces.
 ${quietLine(src.ultQuiet)}- Powers never leave you without a legal move, and the clock stops while they play out.
 
-### The God King {#god-king}
-He fights on your side in every boss battle and has ${n(src.raid.kingChargesMax, "charge")}:
-- **Play this move:** he plays a strong move for you.
-- **Strike:** he hits the boss, and its next move is a weak one.
-- **Last Stand:** once a battle, he takes back a disastrous move.
+### Your champion {#god-king}
+Your champion fights on your side in every boss battle and has ${n(src.raid.kingChargesMax, "charge")}:
+- **Play this move:** your champion plays a strong move for you.
+- **Strike:** your champion hits the boss, and its next move is a weak one.
+- **Last Stand:** once a battle, your champion takes back a disastrous move.
 
 ### The bosses {#boss-list}
 ${meet.map(line).join("\n")}
@@ -437,7 +437,7 @@ ${won.map((b) => `${line(b)} Beat him in ${b.unlock === "dungeon" ? "the Holiday
 - His counter shows three items. Rarer items show up more often the higher you climb, and more kinds unlock as your best floor rises.
 - You can hold three items. Between floors, the seal will buy back anything you hold for half of what you paid.
 - The piece items, from the Extra Pawn to Queen's Return, each add a piece to your side when their moment comes, and the game picks the square. An item whose moment never comes stays with you for the next floor.
-- You use other items from your God King's menu on your turn, and using one doesn't use your move. No move made on a Crystal Ball's turn earns a best-move ticket. You can roll the Dice Block once a floor.
+- You use other items from your champion's menu on your turn, and using one doesn't use your move. No move made on a Crystal Ball's turn earns a best-move ticket. You can roll the Dice Block once a floor.
 `,
   };
 }
diff --git a/packages/app/src/i18n/boss/en.json b/packages/app/src/i18n/boss/en.json
index e23227baf..f5244bf62 100644
--- a/packages/app/src/i18n/boss/en.json
+++ b/packages/app/src/i18n/boss/en.json
@@ -595,7 +595,7 @@
   "boss.refused.frozen": "That piece is frozen.",
   "boss.refused.folded": "That piece is folded.",
   "boss.refused.stunned": "Moonlight holds that piece.",
-  "boss.refused.barred": "{name} took that move back.",
+  "boss.refused.barred": "Your champion took that move back.",
   "boss.refused.beam": "The beam blocks that move.",
   "boss.refused.scatter": "Scatter shot blocks that square.",
   "boss.refused.shield": "A shield guards that piece.",
@@ -706,16 +706,16 @@
   "boss.dock.chances": "[Your chances {from}% → {to}%][+|Chances ][|{from}→{to}%]",
   "boss.dock.losesGame": "[Throws the game away|Loses the game]",
   "boss.dock.takesBlow": "{champion|He|She} takes [the blow|it]!",
-  "boss.dock.backUp": "[{name}|{champion|He|She}] is back up",
-  "boss.dock.fallen": "[{name}|{champion|He|She}] has fallen",
+  "boss.dock.backUp": "[Your champion|{champion|He|She}] is back up",
+  "boss.dock.fallen": "[Your champion|{champion|He|She}] has fallen",
   "boss.dock.takenBack": "{move} [is ]taken back",
   "boss.dock.leavesYou": "[{champion|He|She} leaves you ]{bolt}×{n}[+| for you]",
   "boss.dock.powerUps": "power-ups",
   "boss.dock.pickAgain": "Pick again",
   "boss.dock.crowdPicksAgain": "[The crowd picks|Pick] again",
-  "boss.dock.answers": "[{name}|{champion|He|She}] answers[ the call]…",
+  "boss.dock.answers": "[Your champion|{champion|He|She}] answers[ the call]…",
   "boss.dock.counting": "Counting[ the votes]…",
-  "boss.dock.kingPlays": "[{name}|{champion|He|She}] plays {move}",
+  "boss.dock.kingPlays": "[Your champion|{champion|He|She}] plays {move}",
   "boss.dock.crowdPlays": "Crowd[ plays|:] {move}",
   "boss.dock.watched": "[You watched · best |Best: ]{move}",
   "boss.dock.calledNoScore": "[{n} of {of} called {champion|him|her} · ]no score",
diff --git a/packages/app/src/i18n/tower/en.json b/packages/app/src/i18n/tower/en.json
index 43addaee7..a3854f05b 100644
--- a/packages/app/src/i18n/tower/en.json
+++ b/packages/app/src/i18n/tower/en.json
@@ -164,8 +164,8 @@
   "tower.rookJoins": "A rook joins your back rank",
   "tower.queenJoins": "A queen joins your back rank",
   "tower.item": "Tower item",
-  "tower.rollFrom": "Roll from {champion}",
-  "tower.useFrom": "Use from {champion}",
+  "tower.rollFrom": "Roll from your champion",
+  "tower.useFrom": "Use from your champion",
   "tower.extraTimeUse": "Adds 5 minutes to your clock.",
   "tower.hushUse": "Stops their next power.",
   "tower.extraStrikeUse": "A Strike with no charge.",
@@ -209,7 +209,7 @@
   "tower.slowStart": "Slow Start",
   "tower.slowStartLine": "The bosses' first power and ultimate come 5 turns later.",
   "tower.extraStrike": "Extra Strike",
-  "tower.extraStrikeLine": "{champion} gets one more Strike this floor.",
+  "tower.extraStrikeLine": "Your champion gets one more Strike this floor.",
   "tower.roadblock": "Roadblock",
   "tower.roadblockLine": "Blocks the square the bosses most want to move to, for one move.",
   "tower.freeze": "Freeze",
@@ -221,7 +221,7 @@
   "tower.pawnPair": "Pawn Pair",
   "tower.pawnPairLine": "A pawn joins your third rank each time you lose one, twice.",
   "tower.secondStand": "Second Stand",
-  "tower.secondStandLine": "{champion}'s Last Stand can save you twice this floor.",
+  "tower.secondStandLine": "Your champion's Last Stand can save you twice this floor.",
   "tower.reinforcementBishop": "Reinforcement Bishop",
   "tower.reinforcementBishopLine": "A bishop joins your back rank when you're 2 pawns down after move 10.",
   "tower.comebackKnight": "Comeback Knight",
diff --git a/packages/app/src/power-words.ts b/packages/app/src/power-words.ts
index 26e915c24..341c8cf41 100644
--- a/packages/app/src/power-words.ts
+++ b/packages/app/src/power-words.ts
@@ -23,7 +23,7 @@ export const POWER_WORDS: Record<PowerId, string> = {
   sawswap: "Saw Swap",
   drag: "lassos your pieces",
   showdown: "Showdown",
-  nohelp: "no God King help",
+  nohelp: "no champion help",
   bullet: "Bullet",
   tusks: "fuses two pawns into an elephant",
   slam: "Mammoth Slam",
diff --git a/packages/app/src/refused.ts b/packages/app/src/refused.ts
index b8c586e19..3d55476be 100644
--- a/packages/app/src/refused.ts
+++ b/packages/app/src/refused.ts
@@ -11,7 +11,6 @@
  */
 import type { StopReason } from "@chessroyale/core";
 import { stopReason, heldIn, type StopFields } from "@chessroyale/chess";
-import { championText } from "./champion-on.ts";
 import { dockSay, dockTold } from "./dock-lines.ts";
 import { pieceWord } from "./boss-words.ts";
 import { birdieClearLine } from "./characters/birdie-lines.ts";
@@ -40,7 +39,7 @@ export const REFUSED: Record<StopReason | "frozen" | "folded" | "stunned" | "diz
   folded: "That piece is folded.",
   stunned: "Moonlight holds that piece.",
   // (Said with the champion's own name: refusedLine.)
-  barred: "The God King took that move back.",
+  barred: "Your champion took that move back.",
   // (Chandy's: the beam (its walls, or one of your pieces in it), a scatter shot's square, a shield, a dizzy piece.)
   beam: "The beam blocks that move.",
   scatter: "Scatter shot blocks that square.",
@@ -92,7 +91,7 @@ function whyRefused(boss: BossLike, fen: string, move: string): string {
     const line = whyRefused({ ...b, side: undefined }, fen, move);
     if (line !== REFUSED_OTHER) return line;
   }
-  if (boss.barred && boss.barred === move) return championText(REFUSED.barred);
+  if (boss.barred && boss.barred === move) return REFUSED.barred;
   // (Ginger's ice: the frozen piece's own move, or castling with a frozen rook.)
   if (boss.powers?.iced?.length && heldIn(fen, move, boss.powers.iced)) return REFUSED.frozen;
   // (Folio's folded piece: its own move, or castling with a folded rook.)
diff --git a/packages/app/src/screens/Crowd.tsx b/packages/app/src/screens/Crowd.tsx
index f90f04d40..f4d5f1e82 100644
--- a/packages/app/src/screens/Crowd.tsx
+++ b/packages/app/src/screens/Crowd.tsx
@@ -3,7 +3,7 @@ import { ItemBoard, PowerBoard, battleDecor, crowdView } from "../components/Bos
 import { partsOf } from "../boss-side.ts";
 import { applyMove, inCheck, pieceAt, sideToMove } from "@chessroyale/chess";
 import { seenFen, seenSan } from "../camo.ts";
-import { championName, championWho, TheChampion } from "../champion-on.ts";
+import { championWho } from "../champion-on.ts";
 import { noteMove } from "../champion-reacts.ts";
 import { blunderWords, capitalised, chancesOf, crowdMoveCues, standCost, type KingCue } from "../godKing.ts";
 import { CUT_NAMES, brilliance, cutTimeline, type Augment } from "@chessroyale/core";
@@ -520,7 +520,7 @@ export function CrowdReveal({ match, mine, board, until }: { match: GameView; mi
                   <span class={`dock-line${blow ? " dk-extra" : ""}`}>
                     <strong class="gold">
                       {blow ? <Long><Glyph id="crown" /> </Long> : <Extra><Glyph id="crown" /> </Extra>}
-                      {blow ? marked("boss.dock.takesBlow", { champion: championWho() }) : marked(back ? "boss.dock.backUp" : "boss.dock.fallen", { name: TheChampion(), champion: championWho() })}
+                      {blow ? marked("boss.dock.takesBlow", { champion: championWho() }) : marked(back ? "boss.dock.backUp" : "boss.dock.fallen", { champion: championWho() })}
                     </strong>
                   </span>
                   <span class="dock-line stand-line muted">
@@ -544,7 +544,7 @@ export function CrowdReveal({ match, mine, board, until }: { match: GameView; mi
                   {!landed ? (
                     mine.king ? (
                       <strong>
-                        <Glyph id="crown" /> {marked("boss.dock.answers", { name: TheChampion(), champion: championWho() })}
+                        <Glyph id="crown" /> {marked("boss.dock.answers", { champion: championWho() })}
                       </strong>
                     ) : (
                       <>
@@ -555,7 +555,7 @@ export function CrowdReveal({ match, mine, board, until }: { match: GameView; mi
                   ) : mine.king ? (
                     <>
                       <strong class="gold">
-                        <Glyph id="crown" /> {marked("boss.dock.kingPlays", { name: championName(), champion: championWho(), move: seenSan(fen, mine.result.playedMove) })}
+                        <Glyph id="crown" /> {marked("boss.dock.kingPlays", { champion: championWho(), move: seenSan(fen, mine.result.playedMove) })}
                       </strong>
                     </>
                   ) : (
diff --git a/packages/app/src/screens/Home.tsx b/packages/app/src/screens/Home.tsx
index 7cb30a304..a87bd7371 100644
--- a/packages/app/src/screens/Home.tsx
+++ b/packages/app/src/screens/Home.tsx
@@ -8,7 +8,6 @@ import { CROWD_PARTY_MAX, BOSS_TIERS, type SoloBot, FRONT_DOOR, adminPlayable, b
 import { useAccount } from "./Profile.tsx";
 import { warmLocker } from "./Crates.tsx";
 import { bossAloneElo, chosenDifficulty, rememberDifficulty } from "../boss-difficulty.ts";
-import { championText } from "../champion-on.ts";
 import { powersLine } from "../power-words.ts";
 import { BossDifficulty } from "../components/BossDifficulty.tsx";
 import { isAdmin, maiaAllowed, maiaLikely, maiaEarly } from "../boss-brain.ts";
@@ -283,7 +282,7 @@ export function BossMenu({
                     <span class="br-skulls">
                       <Skulls n={bossThreat(elo)} />
                     </span>
-                    <span class="br-powers">{championText(powersLine(b, strangerUltsNow() ?? undefined))}</span>
+                    <span class="br-powers">{powersLine(b, strangerUltsNow() ?? undefined)}</span>
                   </span>
                 </span>
                 <span class="br-elo">
diff --git a/packages/app/src/styles.css b/packages/app/src/styles.css
index 4555aef1d..16116a4a8 100644
--- a/packages/app/src/styles.css
+++ b/packages/app/src/styles.css
@@ -22345,27 +22345,32 @@ img.qicon {
 }
 .sq-match {
   display: flex;
-  gap: 3px;
-  padding: 5px 3px 3px;
+  gap: 5px;
+  padding: 7px 4px 4px;
   border-radius: 7px;
   background:
     linear-gradient(90deg, var(--sq-a) 0 50%, var(--sq-b) 50% 100%) top / 100% 3px no-repeat,
     var(--surface);
 }
+/* (Your match: a gold ground, so the one gold ring in it is the board you're looking at.) */
 .sq-match.ours {
-  box-shadow: inset 0 0 0 2px var(--accent);
+  background-color: color-mix(in srgb, var(--accent) 24%, var(--surface));
 }
 .sq-match.done {
   opacity: 0.5;
 }
+/* A tiny board (Dec 26): everything about it is inside its own box. The box is its frame, with the board in it and one line under the
+   board for its marks (YOU, NEXT, a finished board's check mark or ½). Only the ring of the board you're looking at is outside, in the gap. */
 .sq-tiny {
+  --sq-frame: var(--line);
   position: relative;
   display: block;
+  box-sizing: border-box;
   width: var(--tb);
-  padding: 0;
+  padding: 2px 2px 0;
   border: 0;
-  background: none;
-  border-radius: 3px;
+  background: var(--sq-frame);
+  border-radius: 4px;
 }
 button.sq-tiny {
   cursor: pointer;
@@ -22373,58 +22378,45 @@ button.sq-tiny {
 .sq-tiny .tiny-board {
   width: 100%;
 }
-.sq-tiny.on .tiny-board {
-  outline: 2px solid var(--accent);
-  outline-offset: 1px;
+.sq-tiny.on {
+  box-shadow: 0 0 0 2px var(--accent);
 }
 .sq-tiny.over .tiny-board {
   opacity: 0.4;
   filter: grayscale(1);
 }
-/* A finished board (Nov 5, round 2): not grayed, a border in the winning squad's color and its check mark in a corner;
-   a drawn board a neutral border and "½". */
-.sq-tiny.is-won .tiny-board,
-.sq-tiny.is-draw .tiny-board {
-  opacity: 1;
-  filter: none;
-  box-shadow: 0 0 0 2px var(--sq-won, var(--muted));
+.sq-foot {
+  display: flex;
+  align-items: center;
+  justify-content: center;
+  gap: 3px;
+  height: 11px;
+}
+.sq-tiny.is-you {
+  --sq-frame: var(--accent);
 }
-.sq-tiny.is-draw .tiny-board {
-  box-shadow: 0 0 0 2px var(--muted);
+/* A finished board (Nov 5, round 2): not grayed, its frame in the winning squad's color with a check mark; a drawn board a
+   neutral frame and "½". */
+.sq-tiny.is-won {
+  --sq-frame: var(--sq-won);
 }
-.sq-tiny.is-won.on .tiny-board,
-.sq-tiny.is-draw.on .tiny-board {
-  outline-offset: 3px;
+.sq-tiny.is-draw {
+  --sq-frame: var(--muted);
+}
+.sq-tiny:is(.is-won, .is-draw) .tiny-board {
+  opacity: 1;
+  filter: none;
 }
 .sq-done {
-  position: absolute;
-  top: -5px;
-  right: -5px;
   display: grid;
   place-items: center;
-  width: 17px;
-  height: 17px;
-  border-radius: 50%;
-  background: var(--sq-won, var(--muted));
   color: #fff;
-  box-shadow: 0 0 0 1.5px var(--surface);
-  pointer-events: none;
-}
-.sq-done.draw {
-  background: var(--surface-2);
-  color: var(--text);
-  box-shadow: 0 0 0 1.5px var(--muted);
-  font-size: 11px;
+  font-size: 10px;
   font-weight: 900;
-  line-height: 1;
+  line-height: 11px;
+  pointer-events: none;
 }
 .sq-mark {
-  position: absolute;
-  left: 50%;
-  bottom: -3px;
-  transform: translateX(-50%);
-  padding: 0 3px;
-  border-radius: 3px;
   font-size: 8px;
   font-weight: 900;
   line-height: 11px;
@@ -22432,13 +22424,17 @@ button.sq-tiny {
   pointer-events: none;
 }
 .sq-mark.you {
-  background: var(--accent);
   color: var(--accent-text);
 }
 .sq-mark.next {
-  background: var(--surface-2);
   color: var(--text);
-  box-shadow: 0 0 0 1px var(--line);
+}
+.sq-tiny:is(.is-won, .is-draw) .sq-mark {
+  padding: 0 2px;
+  border-radius: 2px;
+  background: var(--surface);
+  color: var(--text);
+  line-height: 9px;
 }
 @media (min-width: 900px) and (min-height: 600px) {
   .sq-boards.sq-boards {
@@ -22741,7 +22737,7 @@ button.sq-tiny {
   /* (A Relay's four matches on one line, Dec 17: at 768 × 1024 they wrapped three and one, and the turn order under the board got 77 px,
      4 of its 8 rows. Each a little smaller where the window is too narrow for four at the phone's size; the board keeps its size.) */
   .sq-boards:is(.n9, .n10, .n11, .n12, .n13, .n14, .n15, .n16) {
-    --tb: min(calc((560px - 2 * var(--gutter) - 44px) / 8), calc((100vw - 2 * var(--gutter) - 72px) / 12));
+    --tb: min(calc((560px - 2 * var(--gutter) - 44px) / 8), calc((100vw - 2 * var(--gutter) - 92px) / 12));
   }
 }
 .sq-clockline {
diff --git a/packages/app/src/tower-words.ts b/packages/app/src/tower-words.ts
index 38ff76747..2c7455eb2 100644
--- a/packages/app/src/tower-words.ts
+++ b/packages/app/src/tower-words.ts
@@ -1,5 +1,4 @@
 import { isTowerItem, pieceItemWait, type PieceItemId, type ShopItemView, type TowerItemId, type TowerTier } from "@chessroyale/core";
-import { TheChampion } from "./champion-on.ts";
 import { t, type Key } from "./i18n/index.ts";
 
 /**
@@ -12,8 +11,8 @@ const key = (id: TowerItemId) => `tower.${id.replace(/-(.)/g, (_, c: string) =>
 
 /** (An item this app doesn't know yet, from a newer server: the server's own words.) */
 export const itemName = (i: { id: TowerItemId; name?: string }): string => (isTowerItem(i.id) ? t(key(i.id)) : (i.name ?? ""));
-/** What it does; one about the God King names the champion in play. */
-export const itemLine = (i: { id: TowerItemId; line?: string }): string => (isTowerItem(i.id) ? t(`${key(i.id)}Line`, { champion: TheChampion() }) : (i.line ?? ""));
+/** What it does. */
+export const itemLine = (i: { id: TowerItemId; line?: string }): string => (isTowerItem(i.id) ? t(`${key(i.id)}Line`) : (i.line ?? ""));
 
 /** A tier's word, as the shop shows it beside an item you can buy (core TIER_WORDS). */
 export const TIER_WORD: Readonly<Record<TowerTier, Key>> = { common: "tower.common", uncommon: "tower.uncommon", rare: "tower.rare", "very-rare": "tower.veryRare" };
diff --git a/packages/app/src/town/TowerShop.tsx b/packages/app/src/town/TowerShop.tsx
index d850042fb..4f3ae417a 100644
--- a/packages/app/src/town/TowerShop.tsx
+++ b/packages/app/src/town/TowerShop.tsx
@@ -10,7 +10,7 @@ import { play, warmSounds } from "../sound.ts";
 import { spriteCanvas } from "../characters/sprite-kit.ts";
 import type { Character } from "../characters/sprite.ts";
 import { pickLine } from "./shops/zebra-lines.ts";
-import { SEAL_CLOSED, sealBuyLine, sealHint, sealSellLine, sealStart } from "./seal-lines.ts";
+import { SEAL_CLOSED, SEAL_HINT, sealBuyLine, sealSellLine, sealStart } from "./seal-lines.ts";
 import { TIER_WORD, itemLine, itemName, itemNote } from "../tower-words.ts";
 import { Fit } from "../components/Fit.tsx";
 import { t } from "../i18n/index.ts";
@@ -102,7 +102,7 @@ export function TowerShop({ seal, says, inParty = false, onClose, api = towerApi
     setDealt(a.ok && spot !== undefined && said.shop?.items[spot] && said.shop.items[spot]!.id !== shop.items[spot]?.id ? spot : null);
     // (The first item used from the God King's menu bought in a run: the seal says where it's used, once a run (the server keeps the flag).)
     if (said.hint) {
-      setLine(sealHint());
+      setLine(SEAL_HINT);
       setTalked(true);
     } else if (a.ok && says) {
       setLine(says);
diff --git a/packages/app/src/town/seal-lines.ts b/packages/app/src/town/seal-lines.ts
index 9eadcbcbe..dd913ef08 100644
--- a/packages/app/src/town/seal-lines.ts
+++ b/packages/app/src/town/seal-lines.ts
@@ -1,5 +1,5 @@
 import type { TowerItemId } from "@chessroyale/core";
-import { championName, championVoice, championWords, theChampion } from "../champion-on.ts";
+import { championWords } from "../champion-on.ts";
 
 /**
  * The seal's lines that depend on your climb (Dec 8; town/TowerShop.tsx): plain strings, so the e2e reads them too. His stocked shop's lines
@@ -20,11 +20,9 @@ export const SEAL_CLOSED = "Come back once you've started a climb.";
 
 /**
  * The seal's one hint (Eric, Dec 6: "an easy way, but not obnoxious way, to let people know you tap the king to use it"): in his bubble
- * after the first item used from the God King's menu you buy in a run, never again in that run (server tower-shop.ts sealHint).
+ * after the first item used from your champion's menu you buy in a run, never again in that run (server tower-shop.ts sealHint).
  */
-export const SEAL_HINT = "Tap your king in a match to use it.";
-/** The same with another champion in play: by name, as "your queen" would be the piece. */
-export const sealHint = () => (championName() === "God King" ? SEAL_HINT : SEAL_HINT.replace("your king", championVoice().proper ? championName() : `your ${championName()}`));
+export const SEAL_HINT = "Tap your champion in a match to use it.";
 
 /**
  * His lines as you buy or sell (Eric, Dec 11: "every time you buy something, you should have a different line, probably like 10 different
@@ -76,7 +74,7 @@ export const SEAL_BUY_ITEM: Readonly<Partial<Record<TowerItemId, readonly string
   roadblock: ["Put that in their way and watch them sulk."],
   "slow-start": ["The bosses will take their time warming up. Make the most of it."],
   get "extra-strike"() {
-    return [`One more Strike for ${theChampion()}. ${championWords().He}'ll be pleased.`];
+    return [`One more Strike for your champion. ${championWords().He}'ll be pleased.`];
   },
 };
 export const SEAL_SELL_ITEM: Readonly<Partial<Record<TowerItemId, readonly string[]>>> = {
diff --git a/packages/app/src/tutorial/duel/demo.ts b/packages/app/src/tutorial/duel/demo.ts
index 005c57d79..c17b12ac2 100644
--- a/packages/app/src/tutorial/duel/demo.ts
+++ b/packages/app/src/tutorial/duel/demo.ts
@@ -54,8 +54,8 @@ export function moments(): Record<Point, Moment> {
   let s = newDuel(voteAt);
   put("versus", s, voteAt - IN);
   put("vote", s, voteAt + IN);
-  put("mine", (s = played(pick(s, "w", "blitz", voteAt + IN))), voteAt + IN);
-  put("both", (s = played(pick(s, "b", "rapid", voteAt + 2 * IN))), voteAt + 2 * IN);
+  put("mine", (s = played(pick(s, "w", "rapid", voteAt + IN))), voteAt + IN);
+  put("both", (s = played(pick(s, "b", "bullet", voteAt + 2 * IN))), voteAt + 2 * IN);
   const closed = s.voteEndsAt;
   put("result", (s = tick(s, closed + IN)), closed + IN);
   const counting = s.startsAt! - RANKED_1V1.countdownMs + IN;
diff --git a/packages/app/src/tutorial/duel/steps.ts b/packages/app/src/tutorial/duel/steps.ts
index 21e34a019..457285d1b 100644
--- a/packages/app/src/tutorial/duel/steps.ts
+++ b/packages/app/src/tutorial/duel/steps.ts
@@ -22,8 +22,8 @@ export const DUEL_OPENING = say("intro");
 
 const STEPS: readonly DuelStep[] = [
   { id: "versus", say: say("versus", "match"), light: "duel-pair", before: at("versus") },
-  { id: "vote", say: say("vote"), only: "vote-zone-blitz", before: at("vote"), after: (d) => d.exchange("mine", "both") },
-  { id: "meet", say: say("meet"), light: ["vote-zone-blitz", "vote-zone-rapid"], before: at("both") },
+  { id: "vote", say: say("vote"), only: "vote-zone-rapid", before: at("vote"), after: (d) => d.exchange("mine", "both") },
+  { id: "meet", say: say("meet"), light: ["vote-zone-rapid", "vote-zone-bullet"], before: at("both") },
   { id: "control", say: say("control"), light: "vote-zone-blitz", before: at("result") },
   { id: "line", say: say("line"), only: "duel-line-good-luck", before: at("count"), after: (d) => d.countdown() },
   { id: "you", say: say("you"), light: ["duel-you", "duel-them"], before: at("play") },
diff --git a/packages/app/src/tutorial/duel/words/en.json b/packages/app/src/tutorial/duel/words/en.json
index 3a27bb159..7598c50c3 100644
--- a/packages/app/src/tutorial/duel/words/en.json
+++ b/packages/app/src/tutorial/duel/words/en.json
@@ -2,8 +2,8 @@
   "tutorial.duel.intro": "This is 1 v 1. It's normal chess against one other player, and it counts for rank.",
   "tutorial.duel.versus": "This is who you're playing. {them} is made up, and this game is only for practice.",
   "tutorial.duel.match": "In a real game, we match you with someone near your strength.",
-  "tutorial.duel.vote": "First you both vote on how much time you get. Tap Blitz.",
-  "tutorial.duel.meet": "{them} wants Rapid. When you disagree, the game meets in the middle.",
+  "tutorial.duel.vote": "First you both vote on how much time you get. Tap Rapid.",
+  "tutorial.duel.meet": "{them} wants Bullet. When you disagree, the game meets in the middle.",
   "tutorial.duel.control": "So this is {control}. You each get {minutes} minutes, plus {added} seconds for every move you make.",
   "tutorial.duel.line": "While it counts down, your pawn can say something. Tap \"{line}\"",
   "tutorial.duel.you": "You're at the bottom and {them} is at the top. We've lent you a {tier} rank for now.",
diff --git a/packages/app/src/tutorial/tower/steps.ts b/packages/app/src/tutorial/tower/steps.ts
index ab4385822..2ecf4776e 100644
--- a/packages/app/src/tutorial/tower/steps.ts
+++ b/packages/app/src/tutorial/tower/steps.ts
@@ -1,6 +1,5 @@
 import { BATTLE_TOWER, BOSS_CLOCK, TOWER_PARTY, TOWER_SHOP } from "@chessroyale/core";
 import { deviceNow } from "../../device-time.ts";
-import { TheChampion } from "../../champion-on.ts";
 import type { Step, TutorialContext } from "../types.ts";
 import { FLOOR, HELD, MATE_PLY, PAID, SETTINGS, YOURS, climb } from "./facts.ts";
 import type { FloorDemo } from "./Floor.tsx";
@@ -102,7 +101,7 @@ const LIST: readonly TowerStep[] = [
   { id: "froze", say: k("froze"), light: `square:${HELD.queen}`, end: floor(2) },
   { id: "powers", say: k("powers"), light: "floor-bosses", end: floor(2) },
   { id: "item", say: k("item"), light: "floor-item", end: floor(2) },
-  { id: "king", say: k("king"), vars: () => ({ champion: TheChampion() }), only: "champion-whole", after: (d) => d.floor.openMenu(), end: floor(2, { menu: true }) },
+  { id: "king", say: k("king"), only: "champion-whole", after: (d) => d.floor.openMenu(), end: floor(2, { menu: true }) },
   { id: "roll", say: k("roll"), only: "cmd-dice", after: (d) => d.floor.roll(), end: ROLLED },
   { id: "rolled", say: k("rolled"), vars: (d) => ({ move: d.floor.rolled }), light: `square:${HELD.his}`, end: ROLLED },
   { id: "extra", say: k("extra"), light: "floor-item", end: ROLLED },
diff --git a/packages/app/src/tutorial/tower/words/en.json b/packages/app/src/tutorial/tower/words/en.json
index a9367dae9..7c09ee0c4 100644
--- a/packages/app/src/tutorial/tower/words/en.json
+++ b/packages/app/src/tutorial/tower/words/en.json
@@ -19,7 +19,7 @@
   "tutorial.tower.froze": "Ginger also froze your queen, so she can't move this turn.",
   "tutorial.tower.powers": "Every boss on the floor brings their own powers.",
   "tutorial.tower.item": "You brought an item up with you. This one is a Dice Block, and it works once.",
-  "tutorial.tower.king": "{champion} uses your items for you. Tap the glowing spot.",
+  "tutorial.tower.king": "Your champion uses your items for you. Tap your champion.",
   "tutorial.tower.roll": "Rolling it doesn't use up your move.",
   "tutorial.tower.rolled": "You rolled {move}, one of the bosses' own powers, and now it's on your side.",
   "tutorial.tower.extra": "A Dice Block can also give you an extra piece.",
diff --git a/packages/app/test/boss-told.test.ts b/packages/app/test/boss-told.test.ts
index 9f88ae194..a58252d3c 100644
--- a/packages/app/test/boss-told.test.ts
+++ b/packages/app/test/boss-told.test.ts
@@ -22,7 +22,7 @@ describe("the boss battle's texts found by their English", () => {
     for (const line of [...Object.values(REFUSED), REFUSED_OTHER, ...Object.values(THROUGH), SAW_SWAP_LINE, ...Object.values(STORM_LINES), ...Object.values(STORM_SHORT), NO_RESULT_LINE]) known(line);
     const own = (part: string) => Object.fromEntries(texts.filter(([k]) => k.startsWith(`boss.${part}.`)).map(([k, v]) => [k.slice(part.length + 6), v]));
     expect(own("through")).toEqual(THROUGH);
-    expect(own("refused")).toEqual({ ...REFUSED, barred: "{name} took that move back.", other: REFUSED_OTHER });
+    expect(own("refused")).toEqual({ ...REFUSED, other: REFUSED_OTHER });
   });
 
   it("the carrots' prizes and Chandy's rifle, each a text of its own", () => {
diff --git a/packages/app/test/champion-words.test.ts b/packages/app/test/champion-words.test.ts
index fdb74af05..10eaff3fb 100644
--- a/packages/app/test/champion-words.test.ts
+++ b/packages/app/test/champion-words.test.ts
@@ -1,12 +1,15 @@
-import { afterEach, describe, expect, it } from "vitest";
+import { afterEach, beforeAll, describe, expect, it } from "vitest";
 import { bossDef, towerItem } from "@chessroyale/core";
-import { TheChampion, championText, championWords, setChampion, theChampion } from "../src/champion-on.ts";
+import { championWords, setChampion } from "../src/champion-on.ts";
 import "../src/characters/champions-all.ts";
 import { CHAMPION_VOICES, DEFAULT_CHAMPION, type ChampionVoice } from "../src/characters/champion-voices.ts";
+import { loadWords, t } from "../src/i18n/index.ts";
 import { powersLine } from "../src/power-words.ts";
-import { SEAL_BUY_ITEM, sealHint } from "../src/town/seal-lines.ts";
+import { SEAL_BUY_ITEM, SEAL_HINT } from "../src/town/seal-lines.ts";
 import { TWO_BOARD_LINES } from "../src/two-boards-lines.ts";
 
+beforeAll(() => loadWords(["tower"]));
+
 const NINJA = { ...CHAMPION_VOICES.ninja };
 afterEach(() => {
   Object.assign(CHAMPION_VOICES.ninja, NINJA);
@@ -18,28 +21,26 @@ const said = () => [
   `tap to summon ${championWords().him}`,
   TWO_BOARD_LINES.pickMove,
   TWO_BOARD_LINES.pickStrike,
-  championText(towerItem("extra-strike").line),
-  championText(powersLine(bossDef("recluse"))),
+  towerItem("extra-strike").line,
+  powersLine(bossDef("recluse")),
   ...SEAL_BUY_ITEM["extra-strike"]!,
-  sealHint(),
-  `${TheChampion()} has fallen`,
-  `Roll from ${theChampion()}`,
+  SEAL_HINT,
+  t("tower.rollFrom"),
 ];
 
 describe("the texts about the champion in play", () => {
-  it("the God King's, word for word as they were", () => {
+  it("the God King's: \"your champion\", never his name (Eric, Dec 26)", () => {
     const powers = powersLine(bossDef("recluse"));
-    expect(powers).toContain("no God King help");
+    expect(powers).toContain("no champion help");
     expect(said()).toEqual([
       "tap to summon him",
       "Tap the board he plays on.",
       "Tap the board he strikes.",
-      "The God King gets one more Strike this floor.",
+      "Your champion gets one more Strike this floor.",
       powers,
-      "One more Strike for the God King. He'll be pleased.",
-      "Tap your king in a match to use it.",
-      "The God King has fallen",
-      "Roll from the God King",
+      "One more Strike for your champion. He'll be pleased.",
+      "Tap your champion in a match to use it.",
+      "Roll from your champion",
     ]);
   });
 
@@ -50,12 +51,11 @@ describe("the texts about the champion in play", () => {
       "tap to summon her",
       "Tap the board she plays on.",
       "Tap the board she strikes.",
-      "Reina gets one more Strike this floor.",
-      powersLine(bossDef("recluse")).replace("God King", "Reina"),
-      "One more Strike for Reina. She'll be pleased.",
-      "Tap Reina in a match to use it.",
-      "Reina has fallen",
-      "Roll from Reina",
+      "Your champion gets one more Strike this floor.",
+      powersLine(bossDef("recluse")),
+      "One more Strike for your champion. She'll be pleased.",
+      "Tap your champion in a match to use it.",
+      "Roll from your champion",
     ]);
   });
 });
diff --git a/packages/app/test/champions.test.ts b/packages/app/test/champions.test.ts
index b8e034697..20cab12be 100644
--- a/packages/app/test/champions.test.ts
+++ b/packages/app/test/champions.test.ts
@@ -3,7 +3,7 @@ import { afterEach, describe, expect, it, vi } from "vitest";
 import { LAST_STAND } from "@chessroyale/chess";
 import { CHROMAS, ITEM_COLORS, SHOP, WELCOME_GIFT, bossDef, towerItem, type ChromaId } from "@chessroyale/core";
 import { KING_LINES, REACT_CUES, kingLines } from "../src/godKing.ts";
-import { championChroma, championId, championText, championWords, setChampion, setChampionChroma, setChampionColors } from "../src/champion-on.ts";
+import { championChroma, championId, championWords, setChampion, setChampionChroma, setChampionColors } from "../src/champion-on.ts";
 import { chromaLook, chromaLooks, oklab } from "../src/characters/champion-chromas.ts";
 import { BUNNY_BLACK, BUNNY_PALETTE } from "../src/characters/bunny.ts";
 import { CHAMPIONS } from "../src/characters/champions-all.ts";
@@ -15,7 +15,7 @@ import { KING_REACH } from "../src/characters/side-size.ts";
 import { frameKeys, renderFrame, type Anim, type Frame } from "../src/characters/sprite.ts";
 import { LEAD, glassCloth } from "../src/characters/stained-glass.ts";
 import { powersLine } from "../src/power-words.ts";
-import { SEAL_BUY_ITEM, sealHint } from "../src/town/seal-lines.ts";
+import { SEAL_BUY_ITEM, SEAL_HINT } from "../src/town/seal-lines.ts";
 import { TWO_BOARD_LINES } from "../src/two-boards-lines.ts";
 
 const NAMES = Object.keys(GOD_KING.anims) as GodKingAnim[];
@@ -349,10 +349,10 @@ describe("a text about the champion in play says who that is", () => {
     `tap to summon ${championWords().him}`,
     TWO_BOARD_LINES.pickMove,
     TWO_BOARD_LINES.pickStrike,
-    championText(towerItem("extra-strike").line),
-    championText(powersLine(bossDef("recluse"))),
+    towerItem("extra-strike").line,
+    powersLine(bossDef("recluse")),
     ...SEAL_BUY_ITEM["extra-strike"]!,
-    sealHint(),
+    SEAL_HINT,
   ];
   it("the God Queen's, by her name and she and her", () => {
     setChampion("god-queen");
@@ -360,10 +360,10 @@ describe("a text about the champion in play says who that is", () => {
       "tap to summon her",
       "Tap the board she plays on.",
       "Tap the board she strikes.",
-      "The God Queen gets one more Strike this floor.",
-      powersLine(bossDef("recluse")).replace("King", "Queen"),
-      "One more Strike for the God Queen. She'll be pleased.",
-      "Tap your God Queen in a match to use it.",
+      "Your champion gets one more Strike this floor.",
+      powersLine(bossDef("recluse")),
+      "One more Strike for your champion. She'll be pleased.",
+      "Tap your champion in a match to use it.",
     ]);
   });
 });
diff --git a/packages/app/test/refused.test.ts b/packages/app/test/refused.test.ts
index 97ca25011..2c70be6c7 100644
--- a/packages/app/test/refused.test.ts
+++ b/packages/app/test/refused.test.ts
@@ -41,7 +41,7 @@ describe("the dock's words", () => {
     expect(refusedLine({ id: "bigboy", powers: { scatter: { from: "g3", height: 3, squares: ["f3"], by: "boss", at: 2, until: 2 } } }, AFTER_E4_E5, "g1f3")).toBe("A toy block is in the way.");
     expect(refusedLine({ id: "gingerbread", powers: { iced: ["g1"] } }, AFTER_E4_E5, "g1f3")).toBe("That piece is frozen.");
     expect(refusedLine({ id: "gingerbread", powers: { iced: ["h1"] } }, "k6r/8/8/8/8/8/5N2/4K2R w K - 0 20", "e1g1")).toBe("That piece is frozen.");
-    expect(refusedLine({ id: "gingerbread", barred: "g1f3", powers: {} }, AFTER_E4_E5, "g1f3")).toBe("The God King took that move back.");
+    expect(refusedLine({ id: "gingerbread", barred: "g1f3", powers: {} }, AFTER_E4_E5, "g1f3")).toBe("Your champion took that move back.");
     // (Wrangler's duels: the dock already says to take one; any other refusal, the plain words.)
     expect(refusedLine({ id: "pig", powers: {} }, AFTER_E4_E5, "g1f3")).toBe(REFUSED_OTHER);
     expect(REFUSED_OTHER).toBe("That move isn't allowed this turn.");
diff --git a/packages/app/test/tutorial-duel.test.ts b/packages/app/test/tutorial-duel.test.ts
index 7c9836ebb..f461ea7c8 100644
--- a/packages/app/test/tutorial-duel.test.ts
+++ b/packages/app/test/tutorial-duel.test.ts
@@ -15,7 +15,7 @@ describe("the 1 v 1 tutorial's match", () => {
   const at = moments();
 
   it("is played by the game's own rules, from the vote to checkmate", () => {
-    expect(at.result.state.control).toBe("blitz-rapid");
+    expect(at.result.state.control).toBe("blitz");
     expect(at.mate.state.moves).toEqual([MOVES.e4, MOVES.e5, MOVES.bc4, MOVES.nc6, MOVES.qf3, MOVES.bc5, MOVES.mate]);
     expect(at.mate.state.end).toMatchObject({ result: "1-0", reason: "checkmate" });
     expect(at.bc5.state.drawOffer).toBe("b");
diff --git a/packages/core/src/settings.ts b/packages/core/src/settings.ts
index e9b31e1b9..5029d247d 100644
--- a/packages/core/src/settings.ts
+++ b/packages/core/src/settings.ts
@@ -1895,14 +1895,14 @@ export const TOWER_SHOP = {
     hush: { name: "Hush", line: "The bosses' next power doesn't come.", price: 6, tier: "common", weight: 10, unlockAfter: 0, use: "king", ready: true },
     "extra-pawn": { name: "Extra Pawn", line: "A pawn joins your third rank once you've lost a pawn.", price: 8, tier: "common", weight: 14, unlockAfter: 0, use: "lands", ready: true },
     "slow-start": { name: "Slow Start", line: "The bosses' first power and ultimate come 5 turns later.", price: 8, tier: "common", weight: 10, unlockAfter: 0, use: "start", ready: true },
-    "extra-strike": { name: "Extra Strike", line: "The God King gets one more Strike this floor.", price: 8, tier: "common", weight: 10, unlockAfter: 0, use: "king", ready: true },
+    "extra-strike": { name: "Extra Strike", line: "Your champion gets one more Strike this floor.", price: 8, tier: "common", weight: 10, unlockAfter: 0, use: "king", ready: true },
     roadblock: { name: "Roadblock", line: "Blocks the square the bosses most want to move to, for one move.", price: 8, tier: "uncommon", weight: 8, unlockAfter: 0, use: "king", ready: true },
     freeze: { name: "Freeze", line: "The piece the bosses most want to move is frozen for 2 of their turns.", price: 10, tier: "uncommon", weight: 8, unlockAfter: 0, use: "king", ready: true },
     lullaby: { name: "Lullaby", line: "The bosses' ultimate meters go back to empty.", price: 10, tier: "uncommon", weight: 8, unlockAfter: 5, use: "king", ready: true },
     "sleepy-bosses": { name: "Sleepy Bosses", line: "The bosses play their first 10 moves a little worse.", price: 10, tier: "uncommon", weight: 8, unlockAfter: 5, use: "start", ready: true },
     // (25 since Eric, Dec 11: "This pawn pair should probably cost about 25, not 14"; it sells back for 12.)
     "pawn-pair": { name: "Pawn Pair", line: "A pawn joins your third rank each time you lose one, twice.", price: 25, tier: "uncommon", weight: 6, unlockAfter: 5, use: "lands", ready: true },
-    "second-stand": { name: "Second Stand", line: "The God King's Last Stand can save you twice this floor.", price: 15, tier: "uncommon", weight: 5, unlockAfter: 8, use: "lands", ready: false },
+    "second-stand": { name: "Second Stand", line: "Your champion's Last Stand can save you twice this floor.", price: 15, tier: "uncommon", weight: 5, unlockAfter: 8, use: "lands", ready: false },
     "reinforcement-bishop": { name: "Reinforcement Bishop", line: "A bishop joins your back rank when you're 2 pawns down after move 10.", price: 22, tier: "uncommon", weight: 5, unlockAfter: 5, use: "lands", ready: true },
     "comeback-knight": { name: "Comeback Knight", line: "A knight joins your side when you're 2 pawns down after move 12.", price: 22, tier: "uncommon", weight: 5, unlockAfter: 10, use: "lands", ready: true },
     // (Held one at a time, Eric, Dec 9: "Only allow 1 dice block in your inventory at a time": docs/decisions/2026-12-10-dice-one-held.md.)
-- 
2.43.0


From d894b91f2374535c7345ceaa3333f55b06140e4e Mon Sep 17 00:00:00 2001
From: Claude <noreply@anthropic.com>
Date: Sat, 26 Dec 2026 20:18:26 +0000
Subject: [PATCH 2/5] HunChess AntiCheat: say what it does by itself

Claude-Session: https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
---
 docs/decisions/2026-12-26-anticheat-acts.md            |  8 ++++++++
 .../2026-12-26-tutorial-notes-words-and-boards.md      |  5 ++---
 packages/app/src/handbook/chess-first.ts               | 10 ++++------
 packages/app/src/i18n/landing/en.json                  |  2 +-
 packages/app/src/tutorial/duel/words/en.json           |  4 ++--
 packages/app/test/handbook.test.ts                     |  2 +-
 6 files changed, 18 insertions(+), 13 deletions(-)
 create mode 100644 docs/decisions/2026-12-26-anticheat-acts.md

diff --git a/docs/decisions/2026-12-26-anticheat-acts.md b/docs/decisions/2026-12-26-anticheat-acts.md
new file mode 100644
index 000000000..e50a8ecd8
--- /dev/null
+++ b/docs/decisions/2026-12-26-anticheat-acts.md
@@ -0,0 +1,8 @@
+# What we say HunChess AntiCheat does by itself (Dec 26, 2026)
+
+Eric asked for the line about a person reviewing a case before a ban to go. The front page, the Handbook's Chess first and the 1 v 1 tutorial now
+say "It acts on obvious cheaters by itself, without waiting", and "flagged automatically" in place of "flagged for review automatically".
+
+- It's true: `packages/anticheat` acts on a player at its own bars with no person (docs/areas/fairplay.md).
+- The word is "acts". A ban is still a person's, evasion aside, so nothing may say that cheaters are banned automatically.
+- "Every ban can be appealed" stays, and so do the terms and the privacy policy, which say what may happen to an account we're looking into.
diff --git a/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md b/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md
index e5d033bfc..628e0cc23 100644
--- a/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md
+++ b/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md
@@ -2,9 +2,8 @@
 
 Eric, playing the tutorials:
 
-- **The little boards:** "These boards look really ugly too, these little ones. Look at all the overlapping." The boards stood 3 px apart while
-  their frame, ring, check and YOU were drawn outside each one. Real Squads had it too. Each board now holds its own frame and a foot for its
-  marks. The winner's color and the check stay (Nov 5). Your match has a gold tint in place of its ring. The strip is about 24 px taller in
+- **The little boards:** "These boards look really ugly too, these little ones. Look at all the overlapping." Their frame, ring, check and
+  YOU were drawn outside each board, 3 px apart, in real Squads too. Each board now holds its own frame and a foot for its marks. The winner's color and the check stay (Nov 5). Your match has a gold tint in place of its ring. The strip is about 24 px taller in
   Relay on a phone, taken from the turn order's list, which scrolls. The big board keeps its size.
 - **The vote:** "it still gave blitz. So that seems really wrong." You picked Blitz, they picked Rapid, and the rule gives Blitz 5+3, which looks
   as if your pick had won. Now you pick Rapid, they pick Bullet, and it lands on Blitz 3+2. The rule is unchanged.
diff --git a/packages/app/src/handbook/chess-first.ts b/packages/app/src/handbook/chess-first.ts
index c1b05d24a..52b412beb 100644
--- a/packages/app/src/handbook/chess-first.ts
+++ b/packages/app/src/handbook/chess-first.ts
@@ -47,17 +47,15 @@ export const CHESS_FIRST = {
     anchor: "anticheat",
     title: "HunChess AntiCheat",
     // (Each true of the code, Dec 3: the slow total and playerLevel read games together; the 2nd/3rd check is 1 v 1's (duel-fairplay.ts);
-    // the automated reviewer can never ban (409), a person bans, and only evasion bans by itself, a banned person's new account. The
-    // third is the Handbook's sentence: AntiCheat's silent pool and the lock act with no person, so it promises the review before a
-    // ban and nothing wider. The review of #1225, S6.)
-    bullets: ["Help used only now and then still adds up across your games.", "In 1 v 1 it also looks for the engine's 2nd and 3rd choices.", "A real person reviews the case before anyone is banned."],
+    // the third is what AntiCheat does with no person: docs/areas/fairplay.md. It says "acts", never "bans": a ban is a person's (Eric, Dec 26).)
+    bullets: ["Help used only now and then still adds up across your games.", "In 1 v 1 it also looks for the engine's 2nd and 3rd choices.", "It acts on obvious cheaters by itself, without waiting."],
     lead: "Fair play is protected in layers by HunChess AntiCheat, a system we built ourselves.",
     points: [
       "Our servers check every online move.",
-      "We know how real players at every level play, from millions of games. Play that falls far outside that, in one game or over many, is flagged for review automatically.",
+      "We know how real players at every level play, from millions of games. Play that falls far outside that, in one game or over many, is flagged automatically.",
       "It reads your games together, so getting help only now and then still adds up.",
       "In 1 v 1 it also watches for an engine's second and third choices.",
-      "A real person reviews the case before anyone is banned.",
+      "It acts on obvious cheaters by itself, without waiting for anyone.",
       "A ban covers the player's email or Google account too.",
       "Every ban can be appealed.",
     ],
diff --git a/packages/app/src/i18n/landing/en.json b/packages/app/src/i18n/landing/en.json
index 288cfd797..4d0d4233c 100644
--- a/packages/app/src/i18n/landing/en.json
+++ b/packages/app/src/i18n/landing/en.json
@@ -31,7 +31,7 @@
   "landing.chess3": "Everything you can buy is cosmetic.",
   "landing.cheat1": "Help used only now and then still adds up across your games.",
   "landing.cheat2": "In 1 v 1 it also looks for the engine's 2nd and 3rd choices.",
-  "landing.cheat3": "A real person reviews the case before anyone is banned.",
+  "landing.cheat3": "It acts on obvious cheaters by itself, without waiting.",
   "landing.rank1": "In 1 v 1, rank points lost to a cheater come back.",
   "landing.rank2": "In 1 v 1, new accounts are matched with each other first.",
   "landing.rank3": "Losing to a new account in 1 v 1 costs a proven player less.",
diff --git a/packages/app/src/tutorial/duel/words/en.json b/packages/app/src/tutorial/duel/words/en.json
index 7598c50c3..c79eba419 100644
--- a/packages/app/src/tutorial/duel/words/en.json
+++ b/packages/app/src/tutorial/duel/words/en.json
@@ -25,9 +25,9 @@
   "tutorial.duel.anticheat": "That's one part of HunChess AntiCheat, a system we built ourselves.",
   "tutorial.duel.help": "Using an engine, another device or another person for help is cheating.",
   "tutorial.duel.levels": "We know how real players at every level play, from millions of games.",
-  "tutorial.duel.flagged": "Play that falls far outside that is flagged for review automatically.",
+  "tutorial.duel.flagged": "Play that falls far outside that is flagged automatically.",
   "tutorial.duel.together": "Games are read together, so getting help only now and then still adds up.",
-  "tutorial.duel.person": "A real person reviews the case before anyone is banned, and every ban can be appealed.",
+  "tutorial.duel.person": "It acts on obvious cheaters by itself, without waiting for anyone.",
   "tutorial.duel.report": "You can help too. If something looks wrong, tap the player's name.",
   "tutorial.duel.sheet": "Report is behind the three dots on their profile, and this is what it opens.",
   "tutorial.duel.reads": "A person reads every report. A report alone never bans anyone.",
diff --git a/packages/app/test/handbook.test.ts b/packages/app/test/handbook.test.ts
index 88a042152..6825426f0 100644
--- a/packages/app/test/handbook.test.ts
+++ b/packages/app/test/handbook.test.ts
@@ -33,7 +33,7 @@ describe("the Handbook's contents", () => {
     expect(words(t)).toBeLessThanOrEqual(410);
     expect(anchorsOf(page.sections.find((s) => s.id === "chess-first")!.blocks)).toEqual(["anticheat", "rank-protection"]);
     for (const claim of ["HunChess AntiCheat", "getting help only now and then still adds up", "an engine's second and third choices"]) expect(t).toContain(claim);
-    for (const claim of ["Rank Protection", "you get every point back", "1 v 1 is just chess", "Team modes are real chess too", "Bosses are fun and balanced on purpose", "We test everything before it ships", "Two engines work together", "Fair play is protected in layers", "We know how real players at every level play, from millions of games", "Play that falls far outside that, in one game or over many, is flagged for review automatically", "Nothing is pay-to-win", "Every ban can be appealed", "A real person reviews the case before anyone is banned", "A ban covers the player's email or Google account too"]) expect(t).toContain(claim);
+    for (const claim of ["Rank Protection", "you get every point back", "1 v 1 is just chess", "Team modes are real chess too", "Bosses are fun and balanced on purpose", "We test everything before it ships", "Two engines work together", "Fair play is protected in layers", "We know how real players at every level play, from millions of games", "Play that falls far outside that, in one game or over many, is flagged automatically", "Nothing is pay-to-win", "Every ban can be appealed", "It acts on obvious cheaters by itself, without waiting for anyone", "A ban covers the player's email or Google account too"]) expect(t).toContain(claim);
     // (50 v 50 and Squads have had ranks since Dec 5: MODE_RANKS_LIVE.)
     expect(t).not.toContain("ranked yet");
     // (Eric, Dec 1: never which signals, nor where the checks run.)
-- 
2.43.0


From 38be93c9b0772fdee023f90a685f3ab3447ff85b Mon Sep 17 00:00:00 2001
From: Claude <noreply@anthropic.com>
Date: Sat, 26 Dec 2026 20:48:50 +0000
Subject: [PATCH 3/5] Feet on one line, no champion taps in the Stranger's
 storm, the Handbook keeps what you haven't unlocked to itself

Claude-Session: https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
---
 docs/areas/god-king.md                    |  2 +-
 e2e/boss-side.spec.ts                     | 20 +++++--
 e2e/stranger.spec.ts                      |  4 ++
 packages/app/src/board-size.css           |  4 +-
 packages/app/src/characters/body.ts       | 29 +++++++++++
 packages/app/src/components/BossDock.tsx  | 28 ++++++----
 packages/app/src/components/ResultDuo.tsx |  6 ++-
 packages/app/src/end-screen.css           |  4 +-
 packages/app/src/handbook/content.ts      | 10 ++--
 packages/app/src/screens/Handbook.tsx     |  7 ++-
 packages/app/src/styles.css               | 63 +++++++++--------------
 packages/app/test/body-height.test.ts     | 17 +++++-
 packages/app/test/handbook.test.ts        | 10 ++--
 13 files changed, 135 insertions(+), 69 deletions(-)

diff --git a/docs/areas/god-king.md b/docs/areas/god-king.md
index 9de0a4aef..97a029a7d 100644
--- a/docs/areas/god-king.md
+++ b/docs/areas/god-king.md
@@ -40,7 +40,7 @@ Lane: `god-king`. The bosses' own rules and art are on [bosses.md](bosses.md).
 - **Charges.** He has up to `kingChargesMax` (3) charges. Online, his strike's message says how many are left (`charges`), so his crowns drop as he strikes. Power-ups convert to charges (`kingPowerUpsPerCharge`).
   Tapping him opens his command menu (150 px wide at its own size, each row as Eric drew it on Dec 9: the icon and the bold name centered as
   one, the note centered under them, his commands without an icon; beside the board, twice its own size where it fits, else the largest step down that is whole in the screen, off the
-  board on a computer and above his drawing, its tail over his head: `fitCommandMenu` in BossDock.tsx, `--gkm`; under the board, a phone's or an upright tablet's, its old size, as it opens over the board; no ring or box round him
+  board on a computer and above his drawing: `fitCommandMenu` in BossDock.tsx, `--gkm`; under the board, a phone's or an upright tablet's, its old size, as it opens over the board; no ring or box round him
   while it's open or he has the focus; Eric, Dec 8, [2026-12-08-tower-side-r2.md](../decisions/2026-12-08-tower-side-r2.md)): **play this move** (he plays the best move for the crowd, with his bolt) or
   **strike the boss** (three bolts and slashes on the boss's king: the boss's next move is weakened by
   `kingStrikeLoss`, and the boss's rage meter gains `BOSS_POWERS.rageStrike`, a quarter of it, at the boss's
diff --git a/e2e/boss-side.spec.ts b/e2e/boss-side.spec.ts
index 106decc52..f650d7a23 100644
--- a/e2e/boss-side.spec.ts
+++ b/e2e/boss-side.spec.ts
@@ -4,7 +4,7 @@ import { BOSS_KITS, placeFacing } from "../packages/app/src/characters/kits.ts";
 import { GOD_KING } from "../packages/app/src/characters/god-king.ts";
 import { SIDE_FEEL } from "../packages/app/src/characters/side-size.ts";
 import { renderFrame, type Character } from "../packages/app/src/characters/sprite.ts";
-import { bodyHeight } from "../packages/app/src/characters/body.ts";
+import { bodyHeight, soleRows } from "../packages/app/src/characters/body.ts";
 import { BOARD_SEL, asAdmin, bossAloneFromHome, engineTop, settled, submitMove, test, expectSameBoxes } from "./helpers.ts";
 import { phase } from "./boss-battle.ts";
 
@@ -455,8 +455,8 @@ for (const [name, kit] of Object.entries(BOSS_KITS)) {
         const cv = fig?.querySelector(".boss-char-sprite");
         const king = [...document.querySelectorAll(".boss-dock .gk-unit .gk-canvas")].find((x) => x.getBoundingClientRect().width > 0);
         // (The result screen: his frame's scale on the page, and your pawn's drawn height from its painted pixels.)
-        let scale = 0, pawnDrawn = 0;
-        const piece = document.querySelector<HTMLElement>(".results-duo .you-pawn-bob piece");
+        let scale = 0, pawnDrawn = 0, pawnFoot = 0;
+        const piece = document.querySelector<HTMLElement>(".results-duo .you-pawn-bob piece, .boss-dock.dk-pawn .you-pawn-bob piece");
         if (cv instanceof HTMLCanvasElement && piece) {
           scale = cv.getBoundingClientRect().height / fh;
           const img = new Image();
@@ -469,11 +469,15 @@ for (const [name, kit] of Object.entries(BOSS_KITS)) {
           const pd = g.getImageData(0, 0, N, N).data;
           let y0 = N, y1 = -1;
           for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (pd[(y * N + x) * 4 + 3]! > 8) ((y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)));
-          pawnDrawn = ((y1 + 1 - y0) / N) * piece.getBoundingClientRect().height;
+          const pb = piece.getBoundingClientRect();
+          pawnDrawn = ((y1 + 1 - y0) / N) * pb.height;
+          pawnFoot = pb.top + ((y1 + 1) / N) * pb.height;
         }
         return {
           scale,
           pawnDrawn,
+          pawnFoot,
+          sole: Number(document.querySelector<HTMLElement>(".results-duo")?.style.getPropertyValue("--rd-sole") || 0),
           place: fig?.classList.contains("place-bar") ? "bar" : "side",
           mirror: !!cv && new DOMMatrixReadOnly(getComputedStyle(cv).transform).a < 0,
           boss: box(cv),
@@ -499,6 +503,11 @@ for (const [name, kit] of Object.entries(BOSS_KITS)) {
         if (screen === "the battle") {
           expect(r.king, `${at}: the God King drawn`).not.toBeNull();
           inside(onPage(KING_BOXES, r.king!, GOD_KING.w, GOD_KING.h), "the God King");
+          // (Side by side on a computer, your pawn's base is on his soles' line: Eric, Dec 26, "standing on roughly the same pixel".)
+          if (w >= 1100) {
+            const soles = r.king![1]! + ((GOD_KING.foot[1] + soleRows(GOD_KING, "idle")) * (r.king![3]! - r.king![1]!)) / GOD_KING.h;
+            expect(Math.abs(r.pawnFoot - soles), `${at}: your pawn's base ${r.pawnFoot.toFixed(1)} on his soles' line ${soles.toFixed(1)}`).toBeLessThanOrEqual(3);
+          }
         }
         expect(r.you, `${at}: your pawn drawn`).not.toBeNull();
         inside(r.you!, "your pawn");
@@ -507,6 +516,9 @@ for (const [name, kit] of Object.entries(BOSS_KITS)) {
           // his scale here: the pose he rests in after a loss may raise an arm or a prop over his head, Tiger's and Don Dough's.)
           const body = bodyHeight(kit.ch, kit.anims.idle ?? "idle") * r.scale;
           expect(Math.abs(r.pawnDrawn / body - 0.75), `${at}: your pawn ${r.pawnDrawn.toFixed(1)} px tall beside his body's ${body.toFixed(1)} px`).toBeLessThanOrEqual(0.04);
+          // (And it stands on his soles' line, not 12 px over it: Eric, Dec 26.)
+          const soles = r.boss![1]! + (kit.ch.foot[1] + r.sole) * r.scale;
+          expect(Math.abs(r.pawnFoot - soles), `${at}: your pawn's base ${r.pawnFoot.toFixed(1)} on his soles' line ${soles.toFixed(1)}`).toBeLessThanOrEqual(3);
         }
         expect(r.sideways, `${at}: no sideways scroll`).toBeLessThanOrEqual(0);
       }
diff --git a/e2e/stranger.spec.ts b/e2e/stranger.spec.ts
index 08b341a77..fed0be5f2 100644
--- a/e2e/stranger.spec.ts
+++ b/e2e/stranger.spec.ts
@@ -184,6 +184,10 @@ test("his Storm of Two Worlds on a phone: the opening scene (10 to 12 s, his fig
     // (An error on the page takes the match's screen with it: said here, not as whatever is missing next.)
     expect(errors).toEqual([]);
     const pick = await pickNow();
+    // Your champion can't be tapped on any turn of the storm, and can again on the turns without it (Eric, Dec 26: his menu opened and closed itself).
+    const champion = page.locator(".boss-dock .gk-unit-btn");
+    if (pick) await expect(champion, "your champion through the storm").toBeDisabled();
+    else if (!shaded) await expect(champion, "your champion before the storm").toBeEnabled();
     if (pick && !shaded) expect(new Chess(t.fen).get("e2")?.type, "your king where the scene throws it").toBe("k");
     if (!pick && !litBefore && (await page.locator(".boss-dock .mv-row").count())) litBefore = await brightest(page, await rowBox());
     if (pick && !shaded) {
diff --git a/packages/app/src/board-size.css b/packages/app/src/board-size.css
index cfd7da85a..93c70f341 100644
--- a/packages/app/src/board-size.css
+++ b/packages/app/src/board-size.css
@@ -753,11 +753,11 @@
     grid-column: 2;
     grid-row: 2;
     align-self: start;
-    --tb: calc((var(--side-w) - 36px) / 4);
+    --tb: calc((var(--side-w) - 34px) / 4);
   }
   /* (A Relay's twelve: two matches of three a row.) */
   .screen.game.sq-game > .sq-boards:is(.n9, .n10, .n11, .n12, .n13, .n14, .n15, .n16) {
-    --tb: calc((var(--side-w) - 46px) / 6);
+    --tb: calc((var(--side-w) - 40px) / 6);
   }
   .screen.game.sq-game > .sq-panel {
     grid-column: 2;
diff --git a/packages/app/src/characters/body.ts b/packages/app/src/characters/body.ts
index 8f214d798..36d5bf7f9 100644
--- a/packages/app/src/characters/body.ts
+++ b/packages/app/src/characters/body.ts
@@ -36,3 +36,32 @@ export function bodyHeight(ch: Character, anim = "idle"): number {
   cache.set(key, h);
   return h;
 }
+
+/**
+ * How many of his frame's rows his soles reach past his foot row's top edge (`foot[1]`) as he comes to rest in an animation (Eric, Dec 26:
+ * a boss and your pawn "should be standing on roughly the same pixel"): one played once, its last frame, which is held; a loop, the row
+ * most of its frames on the ground end on. His shadow doesn't count, and one drawn off the ground (Folio floats, a frame of a hop) stands
+ * on his foot row.
+ */
+export function soleRows(ch: Character, anim: string): number {
+  const key = `sole|${ch.id}|${anim}`;
+  const hit = cache.get(key);
+  if (hit !== undefined) return hit;
+  const a = ch.anims[anim];
+  const at = new Map<number, number>();
+  for (const f of a ? (a.loop ? a.frames : a.frames.slice(-1)) : []) {
+    const { w, h, data } = renderFrame(ch, f);
+    const least = ch.foot[1] - 3;
+    let y = h - 1;
+    const solid = (row: number) => {
+      for (let x = 0; x < w; x++) if (data[(row * w + x) * 4 + 3]! > 200) return true;
+      return false;
+    };
+    while (y >= least && !solid(y)) y--;
+    if (y >= least) at.set(y, (at.get(y) ?? 0) + 1);
+  }
+  const row = [...at].sort((p, q) => q[1] - p[1] || q[0] - p[0])[0]?.[0];
+  const rows = row === undefined ? 0 : row + 1 - ch.foot[1];
+  cache.set(key, rows);
+  return rows;
+}
diff --git a/packages/app/src/components/BossDock.tsx b/packages/app/src/components/BossDock.tsx
index aeb634fa8..c793affa9 100644
--- a/packages/app/src/components/BossDock.tsx
+++ b/packages/app/src/components/BossDock.tsx
@@ -5,16 +5,17 @@ import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } fr
 import { Fragment, createPortal, memo } from "preact/compat";
 import { BOSS_PARTY, BOSS_POWERS, championDown, isTowerItem, type ItemLook } from "@chessroyale/core";
 import { PARTY_COLORS } from "../board/logic.ts";
-import { bossRules, hangOnClock, hangOnTimeline } from "@chessroyale/chess";
+import { bossRules, hangOnClock, hangOnTimeline, stormOn } from "@chessroyale/chess";
 import { account } from "../account.ts";
 import { aloneFrame, bossAlone, bossTeam, reconnecting, type GameView, type StrikeState } from "../game.ts";
 import { pawnLook } from "../looks.ts";
 import { kingSay, kingVoice, setKingFallen, type KingCue } from "../godKing.ts";
 import { useKingGesture } from "../king-gesture.ts";
 import { championName, championWho, TheChampion } from "../champion-on.ts";
-import { championCant, litBox } from "../characters/champions.ts";
+import { championCant, championOn, litBox } from "../characters/champions.ts";
 import { GOD_KING_MADE, play, playKing, warmChampion, warmSounds } from "../sound.ts";
 import { TICK_FROM_SECONDS, useFrameNow } from "./Countdown.tsx";
+import { soleRows } from "../characters/body.ts";
 import { bigScale, stackScale } from "../characters/side-size.ts";
 import { GodKingFallen, GodKingSprite, kingCommandAct, kingGestureAct, kingRiseAct } from "./GodKing.tsx";
 import { clipEdges } from "./BossCharacter.tsx";
@@ -183,6 +184,9 @@ export function BossDock(props: BossDockProps) {
   // pawn and the God King where and as big as alone, your teammates behind your pawn (`dk-team`). A tower party's floor and the Hidden
   // Boss's room keep the raid's corner (`dk-party`).)
   const team = pawn && bossTeam(match) && aloneFrame(match);
+  // (Beside him on a computer it stands on his soles' line: how many of his px they reach under his box, whose foot is his foot row's.)
+  const champion = championOn().ch;
+  const sole = useMemo(() => (pawn && computer ? soleRows(champion, "idle") - 1 : 0), [pawn && computer, champion]);
   const raceInBox = computer || (beside && !strip);
   const view = nav?.view;
   const moveNo = (p: number) => `${Math.ceil(p / 2)}${p % 2 === 1 ? "" : "…"}`;
@@ -192,9 +196,12 @@ export function BossDock(props: BossDockProps) {
   // item, which is like when you tap on the king"): the Dice Block's row, live on your turn, greyed with why. With items, his menu opens
   // with no charges left too, his commands greyed.)
   // (v2, Dec 7: every item you carried in is listed there, each with its state; with any, his menu opens with no charges left too.)
-  const kingReady = canCall && charges > 0 && !match.kingCalled && !fallen && !king;
+  // (Through every turn of the Stranger's storm he can't be tapped at all: Eric, Dec 26, "disable tapping of your champion altogether while
+  // his ult is in effect". Before, his menu opened and closed again as each turn's fire or ice began.)
+  const storming = !!boss?.powers && stormOn(boss.powers.stranger, boss.powers.turn);
+  const kingReady = canCall && !storming && charges > 0 && !match.kingCalled && !fallen && !king;
   const holder = match.towerParty ? (account().profile?.user.id ?? null) : "you";
-  const itemsOn = canCall && !fallen && !king && !match.kingCalled && (match.tower || match.towerParty);
+  const itemsOn = canCall && !storming && !fallen && !king && !match.kingCalled && (match.tower || match.towerParty);
   const yours = itemsOn ? itemRows(boss, holder, diceRow(match, holder), { play: match.phase.kind === "play", struck: !!boss?.staggerNext || !!strike?.at, picked: (match.myPick ?? null) !== null }) : [];
   const ready = kingReady || yours.length > 0;
   const cueKey = cues.map((c) => c.key).join("|");
@@ -259,7 +266,7 @@ export function BossDock(props: BossDockProps) {
     );
   return (
     <>
-    <div class={`boss-dock${strip ? " dk-strip" : ""}${pawn ? " dk-pawn" : ""}${pawn && match.party ? (team ? " dk-team" : " dk-party") : ""}${strip && figures ? " dk-stack" : stacks ? stack : ""}`} ref={dockRef} style={figures ? { "--dk-k": figures, "--king-k": figures } : undefined}>
+    <div class={`boss-dock${strip ? " dk-strip" : ""}${pawn ? " dk-pawn" : ""}${pawn && match.party ? (team ? " dk-team" : " dk-party") : ""}${strip && figures ? " dk-stack" : stacks ? stack : ""}`} ref={dockRef} style={{ ...(figures ? { "--dk-k": figures, "--king-k": figures } : {}), ...(sole ? { "--gk-sole": sole } : {}) }}>
       {!figures && row}
       {!wide && !raceInBox && <RaceBadge boss={boss} below />}
       {strip && <div class="dk-panel">{panel}</div>}
@@ -278,6 +285,7 @@ export function BossDock(props: BossDockProps) {
         side={side}
         charges={charges}
         ready={ready}
+        still={storming}
         away={away}
         leaping={leaping}
         command={command}
@@ -793,6 +801,7 @@ const GodKingUnit = memo(function GodKingUnit({
   side,
   charges,
   ready,
+  still = false,
   away,
   leaping,
   command,
@@ -809,6 +818,8 @@ const GodKingUnit = memo(function GodKingUnit({
   side: "w" | "b";
   charges: number;
   ready: boolean;
+  /** Not tappable at all for now, not even for his "can't" (the Stranger's storm). */
+  still?: boolean;
   away: boolean;
   leaping: boolean;
   command?: { mode: "move" | "strike"; startAt: number };
@@ -894,7 +905,7 @@ const GodKingUnit = memo(function GodKingUnit({
       <button
         type="button"
         class="gk-unit-btn"
-        disabled={!ready && !spent}
+        disabled={still || (!ready && !spent)}
         onClick={() => {
           if (ready) return onTap();
           playKing("kingCant");
@@ -998,7 +1009,7 @@ function drawnBox(cv: HTMLCanvasElement): { left: number; top: number; right: nu
 /**
  * His menu sized and placed as it opens, before it's painted (Eric, Dec 8): the largest of MENU_SCALES that is whole inside the screen (and
  * whatever box round it cuts), off the board where he stands beside it (a computer), and above his drawing; moved left or right to fit
- * and up off his head where it must (`transform`), its tail over his head. Measured once, as it opens.
+ * and up off his head where it must (`transform`). Measured once, as it opens.
  */
 function fitCommandMenu(m: HTMLElement | null) {
   const unit = m?.parentElement;
@@ -1016,7 +1027,6 @@ function fitCommandMenu(m: HTMLElement | null) {
   const two = screen.classList.contains("tb-screen");
   if (board && !two && u.left >= board.right - 1) left = Math.max(left, board.right + 4);
   const foot = (him?.top ?? u.top) - 4;
-  const mid = him ? (him.left + him.right) / 2 : u.left + u.width / 2;
   // (Measured without its pop-in, which squashes it for 120 ms.)
   m.style.animation = "none";
   // (Twice as big only where he stands beside the board (a computer, a tablet held across). Under the board (a phone, a tablet upright)
@@ -1039,8 +1049,6 @@ function fitCommandMenu(m: HTMLElement | null) {
       const ty = snap(r.top - y) - r.top;
       m.style.transform = tx || ty ? `translate(${tx}px, ${ty}px)` : "";
       m.style.setProperty("--gks", `${Math.max(1, Math.round(k * dpr)) / dpr}px`);
-      // (Its tail over his head: the middle of his drawing, kept inside the window's rounded corners.)
-      m.style.setProperty("--gk-tail", `${Math.round(Math.min(r.width - 24 * k, Math.max(16 * k, mid - (r.left + tx))))}px`);
       m.classList.add("gk-fit");
       break;
     }
diff --git a/packages/app/src/components/ResultDuo.tsx b/packages/app/src/components/ResultDuo.tsx
index 8add4b492..295a5f486 100644
--- a/packages/app/src/components/ResultDuo.tsx
+++ b/packages/app/src/components/ResultDuo.tsx
@@ -2,7 +2,7 @@ import { useEffect, useState } from "preact/hooks";
 import { KING_ATTACK } from "@chessroyale/chess";
 import type { GameView } from "../game.ts";
 import { drawnBox } from "../screens/TowerBar.tsx";
-import { bodyHeight } from "../characters/body.ts";
+import { bodyHeight, soleRows } from "../characters/body.ts";
 import { bossKitOf, liveKingAttack, placeFacing } from "../characters/kits.ts";
 import { turned } from "../characters/sprite-kit.ts";
 import { pawnLook } from "../looks.ts";
@@ -75,6 +75,8 @@ export function ResultDuo({ match, result, hopAt = 0 }: { match: GameView; resul
   const hit = ka && ch ? drawnBox(`${boss.name}|attack|${ch.w}x${ch.h}${reads ? "|turned" : ""}`, ch, ka.anim) : null;
   const hitBack = hit && ch ? (mirrored && !reads ? hit.right - ch.foot[0] : ch.foot[0] - hit.left) : 0;
   const below = kit ? kit.ch.h - kit.ch.foot[1] : 0;
+  // (Where his soles are as he ends up, so your pawn stands on their line: end-screen.css.)
+  const sole = kit ? soleRows(kit.ch, shows[shows.length - 1]!) : 0;
   const top = kit ? drawnBox(`${boss.name}|${kit.ch.id}`, kit.ch, kit.anims.idle ?? "idle").top : 0;
   const body = kit ? bodyHeight(kit.ch, kit.anims.idle ?? "idle") : 70;
   // (The Hidden Boss's box keeps his frame's empty rows over his head and is at least 172 px at 1.25: end-screen.css, `.ch-recluse`.)
@@ -100,7 +102,7 @@ export function ResultDuo({ match, result, hopAt = 0 }: { match: GameView; resul
         ref={row}
         class={`results-duo rd-is-${result}${attacking ? " rd-attacking" : ""}`}
         data-attack={ka ? stage : undefined}
-        style={{ "--rd-below": below, "--rd-reach": reach, "--rd-l": Math.max(back, hitBack), "--rd-bh": body }}
+        style={{ "--rd-below": below, "--rd-reach": reach, "--rd-l": Math.max(back, hitBack), "--rd-bh": body, "--rd-sole": sole }}
       >
         {/* (`--rd-below`: his frame's rows under his feet, which hang under his box; the end screen keeps room for them under the row.) */}
         {/* (`--rd-top`: the first drawn row of his idle in his frame: the end screen's box starts at his head, not at the frame's empty top,
diff --git a/packages/app/src/end-screen.css b/packages/app/src/end-screen.css
index 52d0b9784..fc430d37b 100644
--- a/packages/app/src/end-screen.css
+++ b/packages/app/src/end-screen.css
@@ -287,8 +287,6 @@
 .es-pawn .you-pawn {
   --pk: 1.45;
   --pw: calc(68px * var(--pk));
-  /* (Its feet on the bosses' feet line, the row's bottom (Eric, Dec 10): the dock's 12 px over the God King's crowns isn't wanted here.) */
-  --feet: 0px;
 }
 /* A level reached: a gold ring bursts from your pawn as it hops. */
 .es-ring {
@@ -1183,6 +1181,8 @@
   margin-left: calc((var(--rd-yw) - 58px) / 2);
 }
 .es-screen .rd-you .you-pawn {
+  /* (On his soles' line: his drawing's soles are `--rd-sole` of his px under his box's foot. body.ts, soleRows.) */
+  --feet: calc(var(--rd-sole, 0) * var(--rd-k) * -1px);
   --pk: var(--rd-pk);
   --pw: calc(68px * var(--pk));
 }
diff --git a/packages/app/src/handbook/content.ts b/packages/app/src/handbook/content.ts
index 1091c819f..74fe2ef3b 100644
--- a/packages/app/src/handbook/content.ts
+++ b/packages/app/src/handbook/content.ts
@@ -116,6 +116,8 @@ export interface HandbookSources {
   modeRanks: typeof MODE_RANKS;
   squads: SquadsSettings;
   roster: readonly BossDef[];
+  /** The bosses unlocked by a win this reader has unlocked (unlocks.ts): the only ones of those the Handbook tells. None for a guest. */
+  unlocked: readonly string[];
   bossClock: typeof BOSS_CLOCK;
   soloParty: { bots: number };
   difficulty: readonly { label: string }[];
@@ -168,6 +170,7 @@ export const HANDBOOK_DEFAULTS: HandbookSources = {
   timeout: TIMEOUT_MOVE,
   ultQuiet: BOSS_POWERS.ultQuiet,
   roster: BOSS_ROSTER,
+  unlocked: [],
   bossClock: BOSS_CLOCK,
   soloParty: SOLO_PARTY,
   difficulty: BOSS_DIFFICULTY,
@@ -406,7 +409,8 @@ function quietLine(q: UltQuietSettings): string {
 
 function bosses(src: HandbookSources): HandbookSection {
   const meet = src.roster.filter(isPlayable);
-  const won = unlockBosses(src.roster);
+  // (A boss unlocked by a win is told only to an account that has unlocked him: Eric, Dec 26, "it's, like, giving away things".)
+  const won = unlockBosses(src.roster).filter((b) => src.unlocked.includes(b.id));
   const line = (b: BossDef) => `- **${b.name}**: ${powersLine(b)}.`;
   const clock = `${num(src.bossClock.bankSeconds / 60)} + ${num(src.bossClock.incrementSeconds)}`;
   return {
@@ -415,7 +419,7 @@ function bosses(src: HandbookSources): HandbookSection {
     body: `
 **You fight a boss on a ${clock} clock.** You can bring up to ${n(src.soloParty.bots, "bot")}. To play with friends, use the Battle Tower in Chess Town.
 
-**Chess Town** is where players meet and chat, and where the bosses have their homes and shops. A hidden boss waits somewhere in town.
+**Chess Town** is where players meet and chat, and where the bosses have their homes and shops.
 
 ### Powers {#powers}
 - Each boss uses a passive power every few turns, and its ultimate when its rage meter fills. The meter fills faster when the boss loses pieces.
@@ -429,7 +433,7 @@ Your champion fights on your side in every boss battle and has ${n(src.raid.king
 
 ### The bosses {#boss-list}
 ${meet.map(line).join("\n")}
-${won.map((b) => `${line(b)} Beat him in ${b.unlock === "dungeon" ? "the Holiday Dungeon" : "the Battle Tower"} to unlock him.${b.id === "stranger" ? "\n  - From floor 20 his Cyclone replaces Frostfire: one of his pieces becomes three, and only one is real. He also brings two ultimates each battle, from his storm, Gravity Well, which pulls pieces toward the middle, and Soul Blade, which takes one of his bishops or knights and one of your rooks off the board.\n  - In Boss Battle he brings his storm once you've won floor 10, Gravity Well after floor 20 and Soul Blade after floor 30." : ""}`).join("\n")}
+${won.map((b) => `${line(b)}${b.id === "stranger" ? "\n  - From floor 20 his Cyclone replaces Frostfire: one of his pieces becomes three, and only one is real. He also brings two ultimates each battle, from his storm, Gravity Well, which pulls pieces toward the middle, and Soul Blade, which takes one of his bishops or knights and one of your rooks off the board.\n  - In Boss Battle he brings his storm once you've won floor 10, Gravity Well after floor 20 and Soul Blade after floor 30." : ""}`).join("\n")}
 
 ### The Battle Tower's shop {#tower-shop}
 - Every floor you win in the Battle Tower pays tickets, which you spend at the seal's shop in the tower's lobby. Tickets and items last for one climb, and he gives you ${n(TOWER_SHOP.startTickets, "ticket")} to get you started.
diff --git a/packages/app/src/screens/Handbook.tsx b/packages/app/src/screens/Handbook.tsx
index f519915eb..49529fc34 100644
--- a/packages/app/src/screens/Handbook.tsx
+++ b/packages/app/src/screens/Handbook.tsx
@@ -3,9 +3,10 @@ import { t } from "../i18n/index.ts";
 import type { ComponentChildren } from "preact";
 import { Fit } from "../components/Fit.tsx";
 import { BackButton } from "../components/FrontDoor.tsx";
-import { HANDBOOK_INTRO, handbookPage } from "../handbook/content.ts";
+import { HANDBOOK_DEFAULTS, HANDBOOK_INTRO, handbookPage } from "../handbook/content.ts";
 import { handbookTarget, pageOf } from "../handbook/route.ts";
 import type { Block, Inline } from "../handbook/markdown.ts";
+import { useUnlocks } from "../unlocks.ts";
 import { RankEmblem } from "../components/RankEmblem.tsx";
 import { Contact, Privacy, Terms, Updated } from "./Legal.tsx";
 
@@ -224,7 +225,9 @@ function BackToTop() {
 }
 
 export function HandbookScreen({ onBack, backLabel = "Back" }: { onBack: () => void; backLabel?: string }) {
-  const page = useMemo(() => handbookPage(), []);
+  // (The bosses you've unlocked by a win are in it; the others aren't told: Eric, Dec 26.)
+  const unlocked = useUnlocks();
+  const page = useMemo(() => handbookPage({ ...HANDBOOK_DEFAULTS, unlocked }), [unlocked]);
   // Opens at the section its address names (a heading, an old FAQ link, /privacy, /terms, /copyright, /refunds, /prices, /contact), else at the top.
   useLayoutEffect(() => {
     const id = handbookTarget(location.pathname, location.hash, (x) => !!document.getElementById(anchor(x)));
diff --git a/packages/app/src/styles.css b/packages/app/src/styles.css
index 16116a4a8..89cd3f294 100644
--- a/packages/app/src/styles.css
+++ b/packages/app/src/styles.css
@@ -6481,8 +6481,7 @@ body:has(.gk-command) > .dk-plus {
     left: 50%;
     translate: -50% 0;
   }
-  .boss-dock > .gk-unit > .gk-bubble::after,
-  .boss-dock > .gk-unit > .gk-command::after {
+  .boss-dock > .gk-unit > .gk-bubble::after {
     right: calc(50% - 7px);
   }
   .boss-dock:not(.dk-beside) > .gk-unit > .gk-bubble {
@@ -6529,9 +6528,6 @@ body:has(.gk-command) > .dk-plus {
   .boss-dock.dk-beside > .gk-unit > .gk-bubble::after {
     right: 26px;
   }
-  .boss-dock.dk-beside > .gk-unit > .gk-command::after {
-    right: 20px;
-  }
 }
 /* The admins' testing buttons on a phone (Eric, Oct 24: "tiny icons next to the king's head, a fish for engine move and a
    lightning bolt for ult"): a ⚡ and a 🐟 beside his head, out of the way of the board, the row and his words (his bubble
@@ -7203,19 +7199,6 @@ body:has(.gk-command) > .dk-plus {
   box-shadow: 0 0 0 calc(2px * var(--gkm)) #0b0b1a, calc(4px * var(--gkm)) calc(6px * var(--gkm)) 0 rgba(0, 0, 0, 0.35);
   animation: gk-command-in 120ms steps(3, end) both;
 }
-.gk-command::after {
-  content: "";
-  position: absolute;
-  right: 20px;
-  bottom: calc(-10px * var(--gkm));
-  border: calc(7px * var(--gkm)) solid transparent;
-  border-top-color: #f4f4f4;
-}
-/* (Its tail over his head wherever the window was moved to fit: BossDock.tsx fitCommandMenu. Above every layout's own place for it.) */
-.boss-dock .gk-unit > .gk-command.gk-fit.gk-fit::after {
-  left: calc(var(--gk-tail) - 7px * var(--gkm));
-  right: auto;
-}
 @keyframes gk-command-in {
   from {
     opacity: 0;
@@ -12039,10 +12022,6 @@ body:has(.gk-command) > .dk-plus {
     right: auto;
     left: 0;
   }
-  .screen.game > .boss-dock .gk-command::after {
-    right: auto;
-    left: 20px;
-  }
   .screen.game .gk-unit {
     height: 134px;
     grid-template-rows: 1fr 14px;
@@ -19050,7 +19029,8 @@ img.qicon {
      there), so it never lies over the dock's row under the board where it comes over the board's corner. */
   .screen.game > .boss-dock.dk-pawn:not(.dk-party) > .you-pawn {
     --pw: calc(168px * var(--king-k, 1));
-    --feet: 0px;
+    /* (On your champion's soles' line, `--gk-sole` of his px under his box: Eric, Dec 26. A px of his is 2 px here. Its box stays.) */
+    --feet: calc(var(--gk-sole, 0) * var(--king-k, 1) * -2px);
     translate: 0 -14px;
     left: calc(100% + var(--first-d, calc(var(--gk-off, 2px) + var(--bs-out, 0px) + 60px * var(--king-k, 1))) - 60px * var(--king-k, 1));
     width: calc(120px * var(--king-k, 1));
@@ -22321,7 +22301,8 @@ img.qicon {
 
 /* -- Every board in the lobby, tiny, across the top -- */
 .sq-boards {
-  --tb: 46px;
+  /* (38 px on a phone, 46 until Dec 26: its marks are under it now, and the card under the big board keeps its room.) */
+  --tb: 38px;
   display: flex;
   flex-wrap: wrap;
   justify-content: center;
@@ -22331,7 +22312,8 @@ img.qicon {
 .sq-boards.n6,
 .sq-boards.n7,
 .sq-boards.n8 {
-  --tb: calc((var(--col) - 2 * var(--gutter) - 20px - 30px) / 8);
+  /* (Each 4 px smaller than the width allows, Dec 26: room for the marks under it, so the card under the board keeps its own.) */
+  --tb: calc((var(--col) - 2 * var(--gutter) - 20px - 62px) / 8);
 }
 .sq-boards.n9,
 .sq-boards.n10,
@@ -22341,12 +22323,13 @@ img.qicon {
 .sq-boards.n14,
 .sq-boards.n15,
 .sq-boards.n16 {
-  --tb: calc((var(--col) - 2 * var(--gutter) - 6px - 20px - 18px) / 8);
+  /* (At most 37 px, Dec 26: with its marks under it a bigger one took a row from the turn order under the board.) */
+  --tb: min(37px, calc((var(--col) - 2 * var(--gutter) - 6px - 20px - 18px) / 8));
 }
 .sq-match {
   display: flex;
-  gap: 5px;
-  padding: 7px 4px 4px;
+  gap: 4px;
+  padding: 5px 3px 3px;
   border-radius: 7px;
   background:
     linear-gradient(90deg, var(--sq-a) 0 50%, var(--sq-b) 50% 100%) top / 100% 3px no-repeat,
@@ -22390,7 +22373,7 @@ button.sq-tiny {
   align-items: center;
   justify-content: center;
   gap: 3px;
-  height: 11px;
+  height: 9px;
 }
 .sq-tiny.is-you {
   --sq-frame: var(--accent);
@@ -22413,13 +22396,13 @@ button.sq-tiny {
   color: #fff;
   font-size: 10px;
   font-weight: 900;
-  line-height: 11px;
+  line-height: 9px;
   pointer-events: none;
 }
 .sq-mark {
   font-size: 8px;
   font-weight: 900;
-  line-height: 11px;
+  line-height: 9px;
   letter-spacing: 0.04em;
   pointer-events: none;
 }
@@ -22737,7 +22720,7 @@ button.sq-tiny {
   /* (A Relay's four matches on one line, Dec 17: at 768 × 1024 they wrapped three and one, and the turn order under the board got 77 px,
      4 of its 8 rows. Each a little smaller where the window is too narrow for four at the phone's size; the board keeps its size.) */
   .sq-boards:is(.n9, .n10, .n11, .n12, .n13, .n14, .n15, .n16) {
-    --tb: min(calc((560px - 2 * var(--gutter) - 44px) / 8), calc((100vw - 2 * var(--gutter) - 92px) / 12));
+    --tb: min(calc((560px - 2 * var(--gutter) - 44px) / 8), calc((100vw - 2 * var(--gutter) - 80px) / 12));
   }
 }
 .sq-clockline {
@@ -29960,9 +29943,6 @@ body.mo-on .mm-scrim {
     left: auto;
     translate: none;
   }
-  .boss-dock.dk-strip > .gk-unit > .gk-command::after {
-    right: 20px;
-  }
   .boss-dock.dk-strip > .gk-unit > .gk-bubble {
     top: 0;
     right: calc(100% + 18px);
@@ -30113,8 +30093,9 @@ body.mo-on .mm-scrim {
    its base sits on his feet's line. */
 .you-pawn {
   --pw: 68px;
-  /* (How high its feet stand above the unit's foot: the God King's crowns' row. A pawn's base is 10% up its square.) */
-  --feet: 12px;
+  /* (How high its feet stand above its box's foot. A pawn's base is 10% up its square. Beside your champion in a battle, his crowns' row:
+     below. Everywhere else none: Eric, Dec 26, the end page's pawn floated 12 px over the boss's feet for crowns that aren't there.) */
+  --feet: 0px;
   /* (Eric, Oct 29: "almost hard to see that it's moving": 1 px.) */
   --bob: 1px;
   position: relative;
@@ -30122,6 +30103,9 @@ body.mo-on .mm-scrim {
   height: 62px;
   pointer-events: none;
 }
+.boss-dock > .you-pawn {
+  --feet: 12px;
+}
 .you-pawn-bob {
   position: absolute;
   left: 50%;
@@ -32005,7 +31989,7 @@ body.mo-on .mm-scrim {
    smaller, the board the rest, so nothing is cut off at the bottom. */
 @media (max-height: 620px) and (max-width: 899px) {
   .sq-relay .sq-boards {
-    --tb: 33px;
+    --tb: 32px;
   }
   .sq-relay .sq-to {
     --sq-row: 16px;
@@ -37214,7 +37198,8 @@ body:has(.lp) {
      there), so it never lies over the dock's row under the board where it comes over the board's corner. */
   .arena:has(> .tower-space) .screen.game > .boss-dock.dk-pawn:not(.dk-party) > .you-pawn {
     --pw: calc(168px * var(--king-k, 1));
-    --feet: 0px;
+    /* (On your champion's soles' line, `--gk-sole` of his px under his box: Eric, Dec 26. A px of his is 2 px here. Its box stays.) */
+    --feet: calc(var(--gk-sole, 0) * var(--king-k, 1) * -2px);
     translate: 0 -14px;
     left: calc(100% + var(--first-d, calc(var(--gk-off, 2px) + var(--bs-out, 0px) + 60px * var(--king-k, 1))) - 60px * var(--king-k, 1));
     width: calc(120px * var(--king-k, 1));
diff --git a/packages/app/test/body-height.test.ts b/packages/app/test/body-height.test.ts
index 5e98291f4..25eb89b58 100644
--- a/packages/app/test/body-height.test.ts
+++ b/packages/app/test/body-height.test.ts
@@ -1,6 +1,6 @@
 import { describe, expect, it } from "vitest";
 import { BOSS_KITS } from "../src/characters/kits.ts";
-import { bodyHeight } from "../src/characters/body.ts";
+import { bodyHeight, soleRows } from "../src/characters/body.ts";
 
 // Every boss has a body height, head to feet (Eric, Dec 5: your pawn beside him is drawn at 3/4 of it), worked out from his idle's pixels.
 describe("bodyHeight", () => {
@@ -15,3 +15,18 @@ describe("bodyHeight", () => {
     expect(bodyHeight(kit.ch)).toBeLessThan(84);
   });
 });
+
+describe("soleRows (Eric, Dec 26: a boss and your pawn stand on the same line)", () => {
+  it("every boss's soles are near his frame's foot row, at rest and beaten", () => {
+    for (const [name, kit] of Object.entries(BOSS_KITS))
+      for (const a of [kit.anims.idle ?? "idle", kit.anims.defeat ?? "defeat"]) {
+        const n = soleRows(kit.ch, a);
+        expect(n, `${name} ${a}`).toBeGreaterThanOrEqual(-2);
+        expect(n, `${name} ${a}`).toBeLessThanOrEqual(6);
+      }
+  });
+  it("follows the frame he rests on: the Stranger beaten stands a row lower than at rest", () => {
+    const { ch } = Object.values(BOSS_KITS).find((k) => k.ch.id === "stranger")!;
+    expect([soleRows(ch, "idle"), soleRows(ch, "defeatLoop")]).toEqual([1, 2]);
+  });
+});
diff --git a/packages/app/test/handbook.test.ts b/packages/app/test/handbook.test.ts
index 6825426f0..1e754bccd 100644
--- a/packages/app/test/handbook.test.ts
+++ b/packages/app/test/handbook.test.ts
@@ -93,9 +93,13 @@ describe("the Handbook says what, never how (Eric, Dec 1)", () => {
     expect(text("crates")).toContain("Our server opens every crate.");
   });
 
-  it("never names the Hidden Boss", () => {
-    expect(own).toContain("A hidden boss waits somewhere in town.");
-    expect(own).not.toMatch(/Hidden Boss|Recluse/);
+  it("never tells of the Hidden Boss, and of a boss unlocked by a win only to whoever has unlocked him (Eric, Dec 26)", () => {
+    expect(own).not.toMatch(/hidden boss|Recluse/i);
+    expect(own).not.toMatch(/The Stranger|\*\*Santa\*\*|^- Santa:|to unlock him/m);
+    const known = handbookPlainText({ ...HANDBOOK_DEFAULTS, unlocked: ["stranger"] });
+    expect(known).toMatch(/The Stranger: /);
+    expect(known).not.toMatch(/Santa: /);
+    expect(handbookPlainText({ ...HANDBOOK_DEFAULTS, unlocked: ["santa"] })).toMatch(/Santa: /);
   });
 });
 
-- 
2.43.0


From 262c82a110905a06ffc2327af0cca32bf950337e Mon Sep 17 00:00:00 2001
From: Claude <noreply@anthropic.com>
Date: Sat, 26 Dec 2026 21:04:42 +0000
Subject: [PATCH 4/5] Notes for the feet, the storm and the Handbook

Claude-Session: https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
---
 docs/areas/battle-tower.md                           |  2 +-
 docs/areas/bosses.md                                 |  1 +
 docs/decisions/2026-12-26-feet-storm-handbook.md     | 12 ++++++++++++
 .../2026-12-26-tutorial-notes-words-and-boards.md    |  4 ++--
 4 files changed, 16 insertions(+), 3 deletions(-)
 create mode 100644 docs/decisions/2026-12-26-feet-storm-handbook.md

diff --git a/docs/areas/battle-tower.md b/docs/areas/battle-tower.md
index 3a8075c80..5b2271db5 100644
--- a/docs/areas/battle-tower.md
+++ b/docs/areas/battle-tower.md
@@ -365,7 +365,7 @@ and best-move tickets (below, "The Crystal Ball and best moves"). An item whose
   won floor the server couldn't save shows why in the XP's place. A won floor has no line above its button (the old "+30 You have N
   tickets." row, its best-move line and "Next: floor 2 …" went); a floor not won keeps its line. The button on every floor is the gold
   arcade "◀ BACK TO THE TOWER" (`tw-back`; its name stays "Back to the Battle Tower", Nov 22), a little further from the quests than the
-  cards are from each other. Your pawn stands on the bosses' feet line (`--feet: 0` in `.es-pawn`). Where the count shows: the card and
+  cards are from each other. Your pawn stands on the bosses' soles (`--rd-sole`, body.ts `soleRows`). Where the count shows: the card and
   the result screen (the lobby and the match's top bar wait for Eric).
 - Calls made: [2026-12-05-tower-tickets.md](../decisions/2026-12-05-tower-tickets.md), [v2's](../decisions/2026-12-07-tower-shop-v2-rules.md).
   Checks: server `tower-shop.test.ts` "tickets last for one climb" (each end path takes them once: started over, out by a loss and by a
diff --git a/docs/areas/bosses.md b/docs/areas/bosses.md
index 108a5bd13..8fbded324 100644
--- a/docs/areas/bosses.md
+++ b/docs/areas/bosses.md
@@ -1297,6 +1297,7 @@ Decision: `docs/decisions/2026-11-02-boss-result-layout.md`. Guard: `e2e/resign.
   `FINISHER_MARGIN_MS` before the hold ends). His block plays in his thinking, at least `FINISHER_BLOCK_MS` (`strangerTurnMs`). On a phone
   his hop never rises above his corner (`hopHeight`). His Frostfire burn is Grex's art, quiet (`FireBurn`'s `quiet`). Your pawn: one of three slashes; his piece lost:
   his block; every third quiet move: his flourish (`kits.ts` `strangerAnim`, the kit's `animOf`). Shout: `gkHyuah`. Test link `&power=finisher[-kind]`.
+  (During the storm's three turns the champion's button is off: BossDock.tsx `storming`, Dec 26.)
   His storm (Nov 27, docs/decisions/2026-11-27-stranger-storm.md; polished: 2026-11-27-stranger-polish.md): its opening scene (`storm`,
   STORM_SCENE's beats, 10 s from his leap, its whole banner before it: POWER_BANNERS) is
   `components/Stranger.tsx` `stormMoment`: his leap to the board's middle (the nudged pieces drawn by it, off the board's own drawing:
diff --git a/docs/decisions/2026-12-26-feet-storm-handbook.md b/docs/decisions/2026-12-26-feet-storm-handbook.md
new file mode 100644
index 000000000..4d53a3940
--- /dev/null
+++ b/docs/decisions/2026-12-26-feet-storm-handbook.md
@@ -0,0 +1,12 @@
+# One line for the feet, no champion taps in the storm, the Handbook keeps the unlocked bosses to itself (Dec 26, 2026)
+
+Eric, after beating the Stranger:
+
+- **The feet:** "they should be standing on roughly the same pixel". The end page lifted your pawn 12 px, for the row of crowns under a
+  champion that only a battle has, and each boss's drawing stops 1 to 3 art rows above its box's bottom, by a different amount. Now your
+  pawn's base goes to the soles beside it: `soleRows` (body.ts) reads them from the drawing, on the end page and in a battle on a computer.
+  Only the pawn's drawing moves, so no box, leap or attack changes. `boss-side.spec.ts` holds it within 3 px for every boss.
+- **The storm:** "disable tapping of your champion altogether while his ult is in effect". His button is off for the storm's three turns.
+- **The Handbook:** "if you haven't unlocked something yet, it shouldn't show in the handbook". A boss you unlock by a win is told of only
+  to an account that has him, and nothing says a hidden boss waits in town. The Claus Crate's odds stay: odds are shown before anyone buys.
+- **The champion's menu:** "This thing has been bothering the piss out of me." The small white triangle under it is gone.
diff --git a/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md b/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md
index 628e0cc23..befc4fa40 100644
--- a/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md
+++ b/docs/decisions/2026-12-26-tutorial-notes-words-and-boards.md
@@ -3,8 +3,8 @@
 Eric, playing the tutorials:
 
 - **The little boards:** "These boards look really ugly too, these little ones. Look at all the overlapping." Their frame, ring, check and
-  YOU were drawn outside each board, 3 px apart, in real Squads too. Each board now holds its own frame and a foot for its marks. The winner's color and the check stay (Nov 5). Your match has a gold tint in place of its ring. The strip is about 24 px taller in
-  Relay on a phone, taken from the turn order's list, which scrolls. The big board keeps its size.
+  YOU were drawn outside each board, 3 px apart, in real Squads too. Each board now holds its own frame and a foot for its marks. The winner's color and the check stay (Nov 5). Your match has a gold tint in place of its ring. The strip is a little taller on a
+  phone, taken from the turn order's list, which scrolls. The big board keeps its size.
 - **The vote:** "it still gave blitz. So that seems really wrong." You picked Blitz, they picked Rapid, and the rule gives Blitz 5+3, which looks
   as if your pick had won. Now you pick Rapid, they pick Bullet, and it lands on Blitz 3+2. The rule is unchanged.
 - **The champion:** "replace the God King, like, as a default to just say your champion ... there's maybe a few spots we want to keep the actual
-- 
2.43.0


From ee3ed7c5039b961cfe41ac90051b1e3bc460ac31 Mon Sep 17 00:00:00 2001
From: Claude <noreply@anthropic.com>
Date: Sat, 26 Dec 2026 21:02:59 +0000
Subject: [PATCH 5/5] Hide puzzles takes the whole of it away, on the account

Eric, Dec 26: hidden, the 1 v 1 search and Auto chess's start look as if there were no puzzles; "Show puzzles" sits in the corner, nothing
loads, and the choice is saved to the account (users.puzzles_off).

Claude-Session: https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
---
 docs/areas/ranked.md                          |  7 +-
 .../2026-12-26-hide-puzzles-whole.md          | 15 ++++
 docs/internal/handbook.md                     |  2 +-
 e2e/ranked-1v1.spec.ts                        | 49 +++++++----
 packages/app/internal/faq-content.ts          |  2 +-
 packages/app/src/account.ts                   | 22 +++++
 packages/app/src/components/SearchPuzzle.tsx  | 84 ++++++++++++-------
 packages/app/src/i18n/queue/en.json           |  1 +
 packages/app/src/prefs.ts                     |  4 +-
 packages/app/src/scene-views.tsx              |  2 +-
 packages/app/src/scenes.ts                    |  2 +-
 packages/app/src/screens/AutoChessStart.tsx   |  7 +-
 packages/app/src/screens/Duel.tsx             | 21 +++--
 packages/app/src/styles.css                   | 33 +++++++-
 packages/app/test/account-load.test.ts        | 12 ++-
 packages/server/src/accounts.ts               | 10 +++
 packages/server/src/api.ts                    | 10 +++
 packages/server/src/reads.ts                  |  4 +-
 packages/server/test/account-data.test.ts     |  2 +-
 packages/server/test/hide-puzzles.test.ts     | 38 +++++++++
 packages/server/test/permissions-table.ts     |  4 +
 21 files changed, 252 insertions(+), 79 deletions(-)
 create mode 100644 docs/decisions/2026-12-26-hide-puzzles-whole.md
 create mode 100644 packages/server/test/hide-puzzles.test.ts

diff --git a/docs/areas/ranked.md b/docs/areas/ranked.md
index a0a9c54d6..220ca4e43 100644
--- a/docs/areas/ranked.md
+++ b/docs/areas/ranked.md
@@ -114,9 +114,10 @@ Lanes: `ranked` (the rating math, ranks, pairing), the director (the game's rule
     (`components/SearchPuzzle.tsx`, `search-puzzles.ts`, `SEARCH_PUZZLES`): 100 Lichess puzzles (CC0, `search-puzzles.json`), their
     difficulty in 1 to 5 filled and hollow stars and "Hide puzzles" over the board, Retry (text and ↻) under it flush right; the other side's
     moves play themselves, a wrong move shows red and is taken back, no skip; solved, a word in the board's middle, then the next (at
-    random, unsolved on this device first). "Hide puzzles" (Dec 21, [2026-12-21-hide-puzzles.md](../decisions/2026-12-21-hide-puzzles.md)):
-    checked, it's remembered on the device (prefs.ts) and no puzzle loads, not even the list (`loadPuzzles` fetches it apart); the board
-    stays in its place, empty and dimmed (where the page is short, the pawns give the board the room, Dec 22: `.dv-puzzling`); a tap during the load or within `SEARCH_PUZZLES.hideTapMs` of the last change is ignored. At the
+    random, unsolved on this device first). "Hide puzzles" (Dec 26, [2026-12-26-hide-puzzles-whole.md](../decisions/2026-12-26-hide-puzzles-whole.md)):
+    the whole of it goes, the pawns as big as with no puzzles in the game, a small "Show puzzles" over the row's right end; saved to the
+    account (`users.puzzles_off`, `usePuzzles`) and nothing loads, in Auto chess too. (Where the page is short, the pawns give the board the
+    room, Dec 22: `.dv-puzzling`.) A tap within `SEARCH_PUZZLES.hideTapMs` of the last change is ignored. At the
     bottom one row: Back (home, still searching: below), Locker (your locker, still searching), Random boss fight (a solo boss battle
     against a random boss on this device, the search going on; not kept or recorded, and a found game ends it with the found sound; its
     result's Home is the stage again, Play again another), Cancel. At a town table the stage is the older one: Cancel, and at the widening
diff --git a/docs/decisions/2026-12-26-hide-puzzles-whole.md b/docs/decisions/2026-12-26-hide-puzzles-whole.md
new file mode 100644
index 000000000..7ae5c597a
--- /dev/null
+++ b/docs/decisions/2026-12-26-hide-puzzles-whole.md
@@ -0,0 +1,15 @@
+# Hide puzzles takes the whole of it away (Dec 26, 2026)
+
+Eric: "When you tap hide puzzle, it should remove the whole thing, the whole container, and then it should like resize the screen to be
+like as if it doesn't exist ever … it should switch to show there, and then it should stay there forever. Like it's a switch on your
+account". It replaces Dec 21's empty, dimmed board (2026-12-21-hide-puzzles.md), on the 1 v 1 search and Auto chess's start.
+
+Hidden, the stage is the plain one: the pawns as big as they'd be with no puzzles in the game, and "Show puzzles" small over the right end
+of the row of buttons. Nothing of a puzzle loads. It's an exception, named by Eric, to "nothing hidden, nothing shifts".
+
+Calls:
+- **On the account:** `users.puzzles_off` (1 hidden, 0 shown, NULL never chosen), POST /api/me/puzzles. NULL leaves the device's own choice
+  from before in force. The device keeps a copy, so the screen is right before the account has loaded.
+- A change that wasn't saved goes back and says why, like Settings' switches.
+- One change per `SEARCH_PUZZLES.hideTapMs`, as before.
+- When an opponent arrives, the versus moment keeps the stage it had, hidden or not, so nothing moves.
diff --git a/docs/internal/handbook.md b/docs/internal/handbook.md
index a118a6ed4..a8fd2e01b 100644
--- a/docs/internal/handbook.md
+++ b/docs/internal/handbook.md
@@ -119,7 +119,7 @@ Squads: Mercenary
 1 v 1 · Classic chess
 ---------------------
 
-- Normal chess against one other person, ranked. Checkmate wins, the clocks are real, and nothing else: no power-ups, no scoring of your moves. One tap on 1 v 1 finds you an opponent near your strength; the longer you wait, the wider the search, and after 45 seconds the search screen says it's expanding. While you wait you can solve puzzles on the small board under the pawns (100 from Lichess, 1 to 5 stars, a new one after each solve; Hide puzzles turns them off until you uncheck it), go Back or to your Locker with the search going on, or start a Random boss fight on your device (not recorded; a found game ends it).
+- Normal chess against one other person, ranked. Checkmate wins, the clocks are real, and nothing else: no power-ups, no scoring of your moves. One tap on 1 v 1 finds you an opponent near your strength; the longer you wait, the wider the search, and after 45 seconds the search screen says it's expanding. While you wait you can solve puzzles on the small board under the pawns (100 from Lichess, 1 to 5 stars, a new one after each solve; Hide puzzles takes them away for good, until you tap Show puzzles), go Back or to your Locker with the search going on, or start a Random boss fight on your device (not recorded; a found game ends it).
 - Colors: the game gives each player White and Black in turn, as evenly as it can, so nobody is stuck on one color. Nobody gets the same color more than 2 games in a row unless it can't be helped; otherwise White goes to whichever of you has had Black more often in your last 10 ranked games (if that's even, whoever had Black last). Your rating doesn't change by color: over many games each color evens out.
 - The time control, voted on the board: before move 1, three zones appear in the middle of the board, Bullet 1+1 on the left, Blitz 3+2 in the middle and Rapid 10+5 on the right, and you both have 10 seconds to drag your pawn into one (or tap one); once you've both picked, the vote ends a moment later, and you can still change your pick until then. The same pick plays that control. Picks next to each other meet in between: Bullet and Blitz make Bullet 2+1, Blitz and Rapid Blitz 5+3. Bullet against Rapid makes Blitz 3+2. If only one of you picks, that pick counts; if neither does, it's Blitz 3+2.
 - The start: as the vote closes, the zone the result belongs to flashes green and the line under the board says the time control (Bullet 2+1 flashes in Bullet's zone, Blitz 5+3 in Blitz's). Then a 5-second countdown runs over the middle of the board before White's first move; both pawns stand at the left end of their own fourth rank, and your 8 quick lines are buttons along your third rank, one a square. A tap says the line from your pawn in a speech bubble and in the chat; your opponent's lines come from their pawn. They follow chat's rules (chat on, signed in, one line every 3 seconds). Leaving during the countdown is a dodge, as during the vote.
diff --git a/e2e/ranked-1v1.spec.ts b/e2e/ranked-1v1.spec.ts
index ccd4cbb6d..ca1f2ed81 100644
--- a/e2e/ranked-1v1.spec.ts
+++ b/e2e/ranked-1v1.spec.ts
@@ -1151,14 +1151,15 @@ test("nobody to play (Dec 17): the row of four, a puzzle on the board (a wrong m
   await expect(a.locator(".screen.game")).toHaveCount(0);
 });
 
-test("Hide puzzles (Dec 21): checked, no puzzle loads and the board keeps its box, remembered after a reload; ten fast taps make one change and one load; Retry under the board, its tap area off every square", { tag: "@phone-only" }, async ({ browser }) => {
+test("Hide puzzles (Eric, Dec 26): the whole of it goes, the pawns as they'd be without it, saved to the account and in Auto chess too, no puzzle loading; Show puzzles brings it back, ten fast taps one change; an opponent arriving moves nothing; Retry off every square", { tag: "@phone-only" }, async ({ browser }) => {
   test.setTimeout(2 * 60_000);
   const a = await player(browser, "Hal Hider");
   const fetched: string[] = [];
   a.on("request", (r) => {
     if (/search-puzzles/.test(r.url())) fetched.push(r.url());
   });
-  await a.goto(`/1v1?nolanding&pool=${poolName()}`);
+  const pool = poolName();
+  await a.goto(`/1v1?nolanding&pool=${pool}`);
   const pz = a.locator(".dv-pz");
   const hide = a.getByRole("checkbox", { name: "Hide puzzles" });
   const retry = a.getByRole("button", { name: "Retry" });
@@ -1173,29 +1174,43 @@ test("Hide puzzles (Dec 21): checked, no puzzle loads and the board keeps its bo
   for (const [x, y] of [[board.x + board.width - sq / 2, board.y + board.height - 2], [board.x + board.width - sq / 2, board.y + 2]]) {
     expect(await a.evaluate(([x, y]) => !!document.elementFromPoint(x!, y!)?.closest(".dv-pz-board"), [x, y])).toBe(true);
   }
-  // Checked: the board empty and dimmed in the same box, Retry greyed.
+  // Hidden: no board, head or Retry left, "Show puzzles" in the corner, and it's the account's.
+  const saved = a.waitForResponse((res) => res.url().endsWith("/api/me/puzzles") && res.ok());
   await hide.click();
-  await expect(hide).toHaveAttribute("aria-checked", "true");
-  await expect(pz).not.toHaveAttribute("data-puzzle");
-  await expect(retry).toBeDisabled();
-  expectSameBoxes((await a.locator(".dv-pz-board").boundingBox())!, board);
-  // Remembered: after a reload it's still checked and the list is never fetched.
-  fetched.length = 0;
+  await saved;
+  await expect(pz).toHaveCount(0);
+  await expect(hide).toHaveCount(0);
+  const show = a.getByRole("button", { name: "Show puzzles" });
+  await expect(show).toBeInViewport({ ratio: 1 });
+  expect(await a.evaluate(async () => ((await (await fetch("/api/me")).json()) as { puzzlesHidden?: boolean }).puzzlesHidden)).toBe(true);
+  // The account's on a device that never chose: still hidden, and the list is never fetched.
+  await a.evaluate(() => localStorage.removeItem("brc.searchPuzzlesHidden"));
   await a.reload();
-  await expect(hide).toHaveAttribute("aria-checked", "true");
-  await a.waitForTimeout(1500);
-  await expect(pz).not.toHaveAttribute("data-puzzle");
+  await expect(show).toBeVisible();
+  await expect.poll(() => a.evaluate(() => localStorage.getItem("brc.searchPuzzlesHidden"))).toBe("1");
+  fetched.length = 0;
+  await a.goto("/autochess?start");
+  await expect(show).toBeVisible();
+  await a.waitForTimeout(1000);
+  await expect(pz).toHaveCount(0);
   expect(fetched).toEqual([]);
-  expectSameBoxes((await a.locator(".dv-pz-board").boundingBox())!, board);
-  // Ten fast taps: the first unchecks it and the rest are ignored; one fetch, and a puzzle plays.
-  await hide.evaluate((el: HTMLElement) => {
+  // Ten fast taps show it once: one fetch, and a puzzle plays.
+  await show.evaluate((el: HTMLElement) => {
     for (let i = 0; i < 10; i++) el.click();
   });
   await expect(pz).toHaveAttribute("data-ply", "1", { timeout: 10_000 });
-  await expect(hide).toHaveAttribute("aria-checked", "false");
   await expect(retry).toBeEnabled();
   expect(fetched).toHaveLength(1);
-  expect(await a.evaluate(() => localStorage.getItem("brc.searchPuzzlesHidden"))).toBe("0");
+  await hide.click();
+  // An opponent arriving with the puzzles hidden: your pawn and the row stay where they were.
+  await a.goto(`/1v1?nolanding&pool=${pool}`);
+  await expect(show).toBeVisible();
+  const places = () => Promise.all([".dv-st-you .dv-st-spot", ".dv-wait-row"].map((sel) => a.locator(sel).boundingBox()));
+  const before = await places();
+  const b = await player(browser, "Pia Pair");
+  await b.goto(`/1v1?nolanding&pool=${pool}`);
+  await expect(a.locator(".dv-versus")).toBeVisible({ timeout: 20_000 });
+  (await places()).forEach((box, n) => expectSameBoxes(box, before[n]!));
 });
 
 test("PLAY's search fits a computer (Dec 17): the row of four in view under the whole puzzle board at 1366 × 768, 1920 × 1080 and 1700 × 1280", { tag: "@phone-only" }, async ({ browser }) => {
diff --git a/packages/app/internal/faq-content.ts b/packages/app/internal/faq-content.ts
index 67d7083b0..1c0e9fe35 100644
--- a/packages/app/internal/faq-content.ts
+++ b/packages/app/internal/faq-content.ts
@@ -474,7 +474,7 @@ export function ranked1v1(R: typeof RANKED_1V1, L: typeof LEAVES = LEAVES, P: ty
   const example = R.tiers[Math.min(2, R.tiers.length - 1)]!.name;
   return `### 1 v 1 · Classic chess {#mode-1v1}
 
-- **Normal chess against one other person, ranked.** Checkmate wins, the clocks are real, and nothing else: no power-ups, no scoring of your moves. One tap on **1 v 1** finds you an opponent near your strength; the longer you wait, the wider the search, and after ${n(R.fewPlayersSeconds, "second")} the search screen says it's expanding. While you wait you can solve puzzles on the small board under the pawns (100 from Lichess, 1 to 5 stars, a new one after each solve; **Hide puzzles** turns them off until you uncheck it), go **Back** or to your **Locker** with the search going on, or start a **Random boss fight** on your device (not recorded; a found game ends it).
+- **Normal chess against one other person, ranked.** Checkmate wins, the clocks are real, and nothing else: no power-ups, no scoring of your moves. One tap on **1 v 1** finds you an opponent near your strength; the longer you wait, the wider the search, and after ${n(R.fewPlayersSeconds, "second")} the search screen says it's expanding. While you wait you can solve puzzles on the small board under the pawns (100 from Lichess, 1 to 5 stars, a new one after each solve; **Hide puzzles** takes them away for good, until you tap **Show puzzles**), go **Back** or to your **Locker** with the search going on, or start a **Random boss fight** on your device (not recorded; a found game ends it).
 - **Colors:** the game gives each player White and Black in turn, as evenly as it can, so nobody is stuck on one color. Nobody gets the same color more than ${n(R.colors.maxInRow, "game")} in a row unless it can't be helped; otherwise White goes to whichever of you has had Black more often in your last ${n(R.colors.recentGames, "ranked game")} (if that's even, whoever had Black last). Your rating doesn't change by color: over many games each color evens out.
 - **The time control, voted on the board:** before move 1, three zones appear in the middle of the board, **${z("bullet")}** on the left, **${z("blitz")}** in the middle and **${z("rapid")}** on the right, and you both have ${n(R.voteSeconds, "second")} to drag your pawn into one (or tap one); once you've both picked, the vote ends a moment later, and you can still change your pick until then. The same pick plays that control. Picks next to each other meet in between: Bullet and Blitz make ${meet("bullet", "blitz")}, Blitz and Rapid ${meet("blitz", "rapid")}. Bullet against Rapid makes ${meet("bullet", "rapid")}. If only one of you picks, that pick counts; if neither does, it's **${controlLabel(def)}**.
 - **The start:** as the vote closes, the zone the result belongs to flashes green and the line under the board says the time control (Bullet 2+1 flashes in Bullet's zone, Blitz 5+3 in Blitz's). Then a ${num(R.countdownMs / 1000)}-second countdown runs over the middle of the board before White's first move; both pawns stand at the left end of their own fourth rank, and your ${n(QUICK_CHAT.maxLines, "quick line")} are buttons along your third rank, one a square. A tap says the line from your pawn in a speech bubble and in the chat; your opponent's lines come from their pawn. They follow chat's rules (chat on, signed in, one line every ${n(QUICK_CHAT.minGapMs / 1000, "second")}). Leaving during the countdown is a dodge, as during the vote.
diff --git a/packages/app/src/account.ts b/packages/app/src/account.ts
index 06ddd51f6..03eaaaf2a 100644
--- a/packages/app/src/account.ts
+++ b/packages/app/src/account.ts
@@ -86,6 +86,8 @@ export interface Profile {
    * its account (the device's). Missing from an older server.
    */
   flag?: Flag;
+  /** The search screens' puzzles hidden (Dec 26; components/SearchPuzzle.tsx). Missing: never chosen (or an older server), so the device's own choice stands. */
+  puzzlesHidden?: boolean;
   /** You've beaten Santa in the Holiday Dungeon (Dec 19: your Claus Crate granted): the board keeper sells you his winter boards. Missing from an older server. */
   beatSanta?: boolean;
   /** The tutorials finished, of the five (Dec 23; tutorial/progress.ts). Missing from an older server. */
@@ -1635,6 +1637,26 @@ export async function saveFlag(patch: { show?: boolean; country?: string }): Pro
   set({ profile: { ...now, flag: flag ?? flagStored ?? p.flag } });
 }
 
+/**
+ * "Hide puzzles" and "Show puzzles" on the search screens (Eric, Dec 26: "it should stay there forever … a switch on your account"): shown
+ * at once and saved, one at a time. Not saved (offline, an error): it goes back to what's stored, and says why.
+ */
+let puzzleSaves: Promise<unknown> = Promise.resolve();
+let puzzlesAsked = 0;
+export async function savePuzzlesHidden(hidden: boolean): Promise<void> {
+  const p = state.profile;
+  if (!p || !hasAccount()) return;
+  const n = ++puzzlesAsked;
+  set({ profile: { ...p, puzzlesHidden: hidden } });
+  const save = puzzleSaves.then(() => api("/api/me/puzzles", { method: "POST", body: JSON.stringify({ hidden }) }));
+  puzzleSaves = save.catch(() => undefined);
+  await save.catch((e: unknown) => {
+    sayWhy(e);
+    const now = state.profile;
+    if (n === puzzlesAsked && now?.user.id === p.user.id) set({ profile: { ...now, puzzlesHidden: p.puzzlesHidden } });
+  });
+}
+
 /** Settings' email rows (Dec 2): a signed-in account's choices, either or both. Not saved (offline, an error): the rows show what's stored. */
 export async function saveEmailChoices(c: Partial<EmailChoices>): Promise<void> {
   const p = state.profile;
diff --git a/packages/app/src/components/SearchPuzzle.tsx b/packages/app/src/components/SearchPuzzle.tsx
index ed30822e4..2ff9f3d26 100644
--- a/packages/app/src/components/SearchPuzzle.tsx
+++ b/packages/app/src/components/SearchPuzzle.tsx
@@ -3,51 +3,83 @@ import { Fit } from "./Fit.tsx";
 import { useEffect, useRef, useState } from "preact/hooks";
 import { SEARCH_PUZZLES } from "@chessroyale/core";
 import { Board } from "./Board.tsx";
+import { savePuzzlesHidden } from "../account.ts";
 import { searchPuzzlesHidden, setSearchPuzzlesHidden } from "../prefs.ts";
+import { useAccount } from "../screens/Profile.tsx";
 import { autoMove, loadPuzzles, markSolved, puzzleAfter, puzzleStars, puzzleUpNow, solvedWord, startPuzzle, takeBack, tryMove, yourTurn, type Puzzle, type PuzzleState } from "../search-puzzles.ts";
 
-/** The board with no pieces: while the puzzles load, or with "Hide puzzles" checked. */
+/** The board with no pieces: while the puzzles load. */
 const EMPTY = "8/8/8/8/8/8/8/8 w - - 0 1";
 
+/** When the choice last changed, on either button (the two are never on screen together). */
+let changedAt = 0;
+
+/**
+ * Whether the search screens' puzzles are hidden, and the change (Eric, Dec 26: "When you tap hide puzzle, it should remove the whole
+ * thing, the whole container … it should switch to show there, and then it should stay there forever"). Hidden, nothing of a puzzle loads
+ * or takes room, and "Show puzzles" sits in the corner over the row of buttons (ShowPuzzles). The account's choice (account.ts), kept on
+ * the device too. A tap within SEARCH_PUZZLES.hideTapMs of the last change is ignored.
+ */
+export function usePuzzles(): { hidden: boolean; hide: () => void; show: () => void } {
+  const mine = useAccount().profile?.puzzlesHidden;
+  const [, redraw] = useState(0);
+  const hidden = mine ?? searchPuzzlesHidden();
+  useEffect(() => {
+    if (mine !== undefined) setSearchPuzzlesHidden(mine);
+  }, [mine]);
+  const change = (next: boolean) => {
+    const now = Date.now();
+    if (now - changedAt < SEARCH_PUZZLES.hideTapMs) return;
+    changedAt = now;
+    setSearchPuzzlesHidden(next);
+    void savePuzzlesHidden(next);
+    redraw((n) => n + 1);
+  };
+  return { hidden, hide: () => change(true), show: () => change(false) };
+}
+
+/** "Show puzzles", in the puzzles' place while they're hidden: small, over the row's right end. */
+export function ShowPuzzles({ onShow }: { onShow?: () => void }) {
+  return (
+    <div class="dv-pz-hidden">
+      <button type="button" class="dv-pz-show" onClick={onShow}>
+        <Fit k="queue.showPuzzles" />
+      </button>
+    </div>
+  );
+}
+
 /**
  * The puzzle board on the 1 v 1 search (Eric, Dec 17: "a small chessboard that has puzzles with difficulty ratings"; search-puzzles.ts
  * has the rules). Over it, the difficulty in hollow and filled stars and "Hide puzzles"; under it, flush right, Retry (it starts the
  * puzzle again). There's no skip: a solved puzzle shows a word in the board's middle ("Nice solve!"), then the next one loads. A wrong
  * move shows red on its square and is taken back. All on this device; a found game simply takes over the screen. Classes `dv-pz-`.
- * "Hide puzzles" (Eric, Dec 21): checked, the puzzles never load (not even their list) and the board stays in its place, empty and
- * dimmed, the difficulty and Retry greyed; it's remembered (prefs.ts). A tap while the list loads, or within SEARCH_PUZZLES.hideTapMs of
- * the last change, is ignored. `initial` / `initialHidden`: a scene's still, held as it is.
+ * "Hide puzzles" takes the whole of it off the screen (`onHide`; usePuzzles). `initial`: a scene's still, held as it is.
  */
-export function SearchPuzzle({ initial, initialWord, initialHidden }: { initial?: PuzzleState; initialWord?: string; initialHidden?: boolean } = {}) {
-  const still = !!initial || initialHidden !== undefined;
-  const [hidden, setHidden] = useState(() => initialHidden ?? (initial ? false : searchPuzzlesHidden()));
+export function SearchPuzzle({ initial, initialWord, onHide }: { initial?: PuzzleState; initialWord?: string; onHide?: () => void } = {}) {
+  const still = !!initial;
   const [s, setS] = useState<PuzzleState | null>(initial ?? null);
   const [word, setWord] = useState<string | null>(initialWord ?? null);
   const lastWord = useRef<string | null>(null);
   const list = useRef<readonly Puzzle[]>([]);
-  const loading = useRef(false);
-  const lastTap = useRef(0);
-  // Puzzles on: the list loads (once for the app), then the puzzle up now starts.
+  // The list loads (once for the app), then the puzzle up now starts.
   useEffect(() => {
-    if (still || hidden) return;
+    if (still) return;
     let live = true;
-    loading.current = true;
     loadPuzzles().then(
       (l) => {
-        loading.current = false;
         if (!live) return;
         list.current = l;
         setS(startPuzzle(puzzleUpNow(l)));
       },
       () => {
         // (Offline: the board stays empty; the next search tries again.)
-        loading.current = false;
       },
     );
     return () => {
       live = false;
     };
-  }, [hidden]);
+  }, []);
   // What plays itself next, after its pause: the other side's move, a wrong move taken back, or the next puzzle after a solve.
   useEffect(() => {
     if (still || !s) return;
@@ -72,26 +104,14 @@ export function SearchPuzzle({ initial, initialWord, initialHidden }: { initial?
     }
   }, [s]);
   const retry = () => {
-    if (!s || hidden) return;
+    if (!s) return;
     setWord(null);
     setS(startPuzzle(s.puzzle));
   };
-  const toggle = () => {
-    const now = Date.now();
-    if (still || loading.current || now - lastTap.current < SEARCH_PUZZLES.hideTapMs) return;
-    lastTap.current = now;
-    const next = !hidden;
-    setSearchPuzzlesHidden(next);
-    setHidden(next);
-    if (next) {
-      setS(null);
-      setWord(null);
-    }
-  };
-  const on = !hidden && !!s;
+  const on = !!s;
   const stars = s ? puzzleStars(s.puzzle.rating) : 0;
   return (
-    <div class={`dv-pz${hidden ? " dv-pz-off" : ""}`} data-puzzle={s?.puzzle.id} data-ply={s?.ply} data-you={s?.you} data-hidden={hidden ? "1" : "0"}>
+    <div class="dv-pz" data-puzzle={s?.puzzle.id} data-ply={s?.ply} data-you={s?.you}>
       <div class="dv-pz-head">
         <span class="dv-pz-level" aria-label={s ? t("queue.stars", { n: stars }) : t("queue.difficulty")}>
           <Fit k="queue.difficulty" hold />{" "}
@@ -100,14 +120,14 @@ export function SearchPuzzle({ initial, initialWord, initialHidden }: { initial?
             <span class="dv-pz-hollow">{"★".repeat(5 - stars)}</span>
           </span>
         </span>
-        <button type="button" role="checkbox" aria-checked={hidden} class="dv-pz-hide" onClick={toggle}>
+        <button type="button" role="checkbox" aria-checked={false} class="dv-pz-hide" onClick={onHide}>
           <span class="dv-pz-box" aria-hidden="true" />
           <Fit k="queue.hidePuzzles" />
         </button>
       </div>
       <div class="dv-pz-board">
         <Board
-          fen={s && !hidden ? s.fen : EMPTY}
+          fen={s ? s.fen : EMPTY}
           orientation={s?.you === "b" ? "black" : "white"}
           lastMove={on ? s!.lastMove : null}
           interactive={on && yourTurn(s!) && !still}
diff --git a/packages/app/src/i18n/queue/en.json b/packages/app/src/i18n/queue/en.json
index d31253ec4..c9550cc1e 100644
--- a/packages/app/src/i18n/queue/en.json
+++ b/packages/app/src/i18n/queue/en.json
@@ -67,5 +67,6 @@
   "queue.difficulty": "Difficulty",
   "queue.stars": "Difficulty: {n} of 5 stars",
   "queue.hidePuzzles": "Hide puzzles",
+  "queue.showPuzzles": "Show puzzles",
   "queue.squads": "Squads · 8 squads of 4"
 }
diff --git a/packages/app/src/prefs.ts b/packages/app/src/prefs.ts
index b5e271654..336aced17 100644
--- a/packages/app/src/prefs.ts
+++ b/packages/app/src/prefs.ts
@@ -267,8 +267,8 @@ export function setPracticeOn(on: boolean) {
 const PUZZLES_HIDDEN_KEY = "brc.searchPuzzlesHidden";
 
 /**
- * "Hide puzzles" on the 1 v 1 search's puzzle board (Eric, Dec 21; components/SearchPuzzle.tsx): checked, no puzzle loads or shows
- * until it's unchecked. Remembered on the device (no preference follows the account yet).
+ * "Hide puzzles" on the search screens (Eric, Dec 21; components/SearchPuzzle.tsx usePuzzles): the device's copy of the account's choice
+ * (Dec 26, account.ts puzzlesHidden), for before the account has loaded and for one that never chose.
  */
 export function searchPuzzlesHidden(): boolean {
   try {
diff --git a/packages/app/src/scene-views.tsx b/packages/app/src/scene-views.tsx
index aea58db17..4936eee20 100644
--- a/packages/app/src/scene-views.tsx
+++ b/packages/app/src/scene-views.tsx
@@ -261,7 +261,7 @@ function DuelSearchScene({ step }: { step: "start" | "mid" | "solved" | "hidden"
     st = autoMove(tryMove(st, p.moves.split(" ")[1]!));
     return step === "mid" ? st : tryMove(st, p.moves.split(" ")[3]!);
   });
-  const wait = { onLocker: noop, onBoss: noop, puzzle: step === "hidden" ? <SearchPuzzle initialHidden /> : <SearchPuzzle initial={puzzle} initialWord={step === "solved" ? "Nice solve!" : undefined} /> };
+  const wait = { onLocker: noop, onBoss: noop, puzzles: { hidden: step === "hidden", hide: noop, show: noop }, puzzle: <SearchPuzzle initial={puzzle} initialWord={step === "solved" ? "Nice solve!" : undefined} /> };
   const stage = searchStage({ state: { kind: "searching", since } }, since + waited, step !== "start", noop, noop, noop, noop, wait, { name: youName(), look: ETCH_LOOK.w, rank: goldRank(34) });
   return (
     <FrontFrame page="queue" nav={computer ? NO_NAV : undefined}>
diff --git a/packages/app/src/scenes.ts b/packages/app/src/scenes.ts
index 66dd03b17..b8d7c6c33 100644
--- a/packages/app/src/scenes.ts
+++ b/packages/app/src/scenes.ts
@@ -35,7 +35,7 @@ export const SCENES: readonly Scene[] = [
   { id: "duel-search", name: "1 v 1: searching, a puzzle on its first move", view: "duelSearch" },
   { id: "duel-search-puzzle", name: "1 v 1: searching at 0:52, a puzzle mid-way", view: "duelSearchPuzzle" },
   { id: "duel-search-solved", name: "1 v 1: searching, a puzzle solved", view: "duelSearchSolved" },
-  { id: "duel-search-hidden", name: "1 v 1: searching, Hide puzzles checked", view: "duelSearchHidden" },
+  { id: "duel-search-hidden", name: "1 v 1: searching, puzzles hidden", view: "duelSearchHidden" },
   { id: "autochess-start", name: "Auto chess: a bot or a player", view: "autochessStart" },
   { id: "autochess-search", name: "Auto chess: searching", view: "autochessSearch" },
   { id: "autochess-waiting", name: "Auto chess: waiting for a friend (the longest name)", view: "autochessWaiting" },
diff --git a/packages/app/src/screens/AutoChessStart.tsx b/packages/app/src/screens/AutoChessStart.tsx
index e4bc6d070..bc1dc7acf 100644
--- a/packages/app/src/screens/AutoChessStart.tsx
+++ b/packages/app/src/screens/AutoChessStart.tsx
@@ -3,7 +3,7 @@ import { useRef } from "preact/hooks";
 import { clockShown } from "../clock-text.ts";
 import { DuelStage, type StageSide } from "../components/DuelStage.tsx";
 import { useFitLines } from "../components/Fit.tsx";
-import { SearchPuzzle } from "../components/SearchPuzzle.tsx";
+import { SearchPuzzle, ShowPuzzles, usePuzzles } from "../components/SearchPuzzle.tsx";
 import { t } from "../i18n/index.ts";
 
 /**
@@ -22,6 +22,7 @@ export function AutoChessStart({ step, you, puzzle, onBack, onBot, onFind, onCan
   const friend = step.kind === "searching" && !lost ? step.with : undefined;
   // (Their name has a line of its own, and a long one gets a smaller font, never a cut.)
   const them = useRef<HTMLSpanElement>(null);
+  const puzzles = usePuzzles();
   useFitLines(them, friend?.name ?? "");
   const under = step.kind === "searching" ? clockShown(step.waitedMs) : step.kind === "choose" ? step.note : undefined;
   return (
@@ -32,7 +33,7 @@ export function AutoChessStart({ step, you, puzzle, onBack, onBot, onFind, onCan
           you={you}
           them={null}
           tap={step.kind === "choose" && onInvite ? { label: t("autochess.inviteFriend"), go: onInvite } : undefined}
-          puzzle
+          puzzle={!puzzles.hidden}
           head={
             <>
               <h2>{t("autochess.title")}</h2>
@@ -53,7 +54,7 @@ export function AutoChessStart({ step, you, puzzle, onBack, onBot, onFind, onCan
             </>
           }
         >
-          {puzzle ?? <SearchPuzzle />}
+          {puzzles.hidden ? <ShowPuzzles onShow={puzzles.show} /> : (puzzle ?? <SearchPuzzle onHide={puzzles.hide} />)}
           <div class="dv-wait-row" role="group" aria-label={t("autochess.play")}>
             <button type="button" class="btn btn-secondary dv-back" disabled={step.kind === "found" && !step.slow} onClick={onBack}>
               <span aria-hidden="true">‹</span> {t("autochess.back")}
diff --git a/packages/app/src/screens/Duel.tsx b/packages/app/src/screens/Duel.tsx
index b35c59f38..a75d8125b 100644
--- a/packages/app/src/screens/Duel.tsx
+++ b/packages/app/src/screens/Duel.tsx
@@ -22,7 +22,7 @@ import { BubbleIcon, ChatPanel, useMedia, type ChatPeople } from "../components/
 import { DuelVote } from "../components/DuelVote.tsx";
 import { DuelRankButton, DuelRankPill } from "../components/DuelRankPill.tsx";
 import { DuelStage, type StageSide } from "../components/DuelStage.tsx";
-import { SearchPuzzle } from "../components/SearchPuzzle.tsx";
+import { SearchPuzzle, ShowPuzzles, usePuzzles } from "../components/SearchPuzzle.tsx";
 import { clockAt, controlShown, linkShown, type DuelQueue, type DuelSession, type DuelSide, type DuelSnapshot } from "../duel.ts";
 import { account, fetchProfile } from "../account.ts";
 import { duelExit, ranked1v1Rank, yourRankShown } from "../ranked.ts";
@@ -81,6 +81,8 @@ export interface SearchWait {
   onLocker: () => void;
   onBoss: () => void;
   puzzle?: ComponentChildren;
+  /** "Hide puzzles" and "Show puzzles" (SearchPuzzle.tsx usePuzzles). */
+  puzzles: ReturnType<typeof usePuzzles>;
 }
 
 /** The row of buttons under the puzzle (the versus moment: the same row, greyed, so nothing moves as the opponent arrives). */
@@ -120,7 +122,7 @@ export function searchStage(queue: Pick<DuelQueue, "state">, now: number, few: b
       label={t("duel.findingOpponent")}
       you={you}
       them={null}
-      puzzle={!!wait}
+      puzzle={!!wait && !wait.puzzles.hidden}
       head={stageHead()}
       waiting={
         <>
@@ -132,7 +134,7 @@ export function searchStage(queue: Pick<DuelQueue, "state">, now: number, few: b
     >
       {wait ? (
         <>
-          {wait.puzzle ?? <SearchPuzzle />}
+          {wait.puzzles.hidden ? <ShowPuzzles onShow={wait.puzzles.show} /> : (wait.puzzle ?? <SearchPuzzle onHide={wait.puzzles.hide} />)}
           <WaitRow onBack={onAway ?? undefined} onLocker={wait.onLocker} onBoss={wait.onBoss} onCancel={onCancel} />
         </>
       ) : (
@@ -166,7 +168,7 @@ export function searchStage(queue: Pick<DuelQueue, "state">, now: number, few: b
  * platform is still empty: their pawn arrives as the versus moment starts, so it holds for the whole of it.
  * (Loaded again at the game's address, `snap.back`: nobody was just found, so the words are left out and their room stays, Dec 24.)
  */
-export function versusStage(snap: DuelSnapshot, puzzle = false) {
+export function versusStage(snap: DuelSnapshot, from: "search" | "puzzle" | null = null) {
   const you = snap.you;
   const side = (c: Color): StageSide => ({ name: snap.players[c].name, look: snap.players[c].look, rank: c === you ? yourRankShown(snap.players[c].rank) : snap.players[c].rank });
   const there = snap.phase === "versus";
@@ -184,12 +186,12 @@ export function versusStage(snap: DuelSnapshot, puzzle = false) {
       them={there ? side(other(you)) : null}
       head={stageHead()}
       waiting={<span class="dv-st-finding">{!snap.back && t("duel.opponentFoundDots")}</span>}
-      puzzle={puzzle}
+      puzzle={from === "puzzle"}
     >
       {/* (From PLAY's search: the line in the puzzle's place and the row greyed, so the pawns stay where they were.) */}
-      {puzzle ? (
+      {from ? (
         <>
-          <div class="dv-pz dv-pz-found">{line}</div>
+          <div class={from === "puzzle" ? "dv-pz dv-pz-found" : "dv-pz-hidden"}>{line}</div>
           <WaitRow />
         </>
       ) : (
@@ -417,6 +419,7 @@ export function DuelFront({
   const [, redraw] = useState(0);
   // (PLAY's search was on this stage: its versus moment keeps the search's frame, so the pawns stay put as the opponent arrives.)
   const searched = useRef(false);
+  const puzzles = usePuzzles();
   if (!session) {
     const q = queue!;
     const s = q.state;
@@ -437,7 +440,7 @@ export function DuelFront({
       redraw((n) => n + 1);
     };
     searched.current = !town;
-    return frame(searchStage(q, now, few, keep, onCancel, onBot, town ? null : onAway, town ? null : { onLocker, onBoss }));
+    return frame(searchStage(q, now, few, keep, onCancel, onBot, town ? null : onAway, town ? null : { onLocker, onBoss, puzzles }));
   }
   const snap = session.snapshot();
   if (snap.gone && !snap.end)
@@ -450,7 +453,7 @@ export function DuelFront({
         </button>
       </div>
     );
-  if (snap.phase === "waiting" || snap.phase === "versus") return frame(versusStage(snap, searched.current));
+  if (snap.phase === "waiting" || snap.phase === "versus") return frame(versusStage(snap, searched.current ? (puzzles.hidden ? "search" : "puzzle") : null));
   const board = <DuelBoard session={session} snap={snap} now={now} onHome={onHome} onAgain={onAgain} home={town ? t("duel.backToTown") : t("duel.home")} over={over} />;
   return gameFrame ? gameFrame(board) : board;
 }
diff --git a/packages/app/src/styles.css b/packages/app/src/styles.css
index 89cd3f294..5808c8ff6 100644
--- a/packages/app/src/styles.css
+++ b/packages/app/src/styles.css
@@ -25862,12 +25862,39 @@ button.sq-tiny {
   font-size: 16px;
   line-height: 1;
 }
-/* Puzzles hidden: the board in its place, empty and dimmed; the difficulty and Retry greyed. */
-.dv-pz-off .dv-pz-board,
-.dv-pz-off .dv-pz-level,
 .dv-pz-retry:disabled {
   opacity: 0.4;
 }
+/* Puzzles hidden (Eric, Dec 26): the stage is the plain one, its pawns as big as they'd be with no puzzles in the game, and "Show puzzles"
+   sits over the row's right end, its tap area 44px tall upward. The versus moment has which side you play there, as tall. */
+.dv-pz-hidden {
+  display: flex;
+  justify-content: flex-end;
+  width: min(100%, 640px);
+  height: 24px;
+}
+.dv-pz-hidden .dv-st-line {
+  width: 100%;
+  line-height: 24px;
+}
+.dv-pz-show {
+  position: relative;
+  height: 24px;
+  padding: 0;
+  border: 0;
+  background: none;
+  color: var(--fd-sub);
+  font: inherit;
+  font-size: 13px;
+  font-weight: 700;
+  white-space: nowrap;
+  cursor: pointer;
+}
+.dv-pz-show::before {
+  content: "";
+  position: absolute;
+  inset: -20px 0 0 -12px;
+}
 .dv-pz-board {
   position: relative;
 }
diff --git a/packages/app/test/account-load.test.ts b/packages/app/test/account-load.test.ts
index 968fb46a3..dc9d2f489 100644
--- a/packages/app/test/account-load.test.ts
+++ b/packages/app/test/account-load.test.ts
@@ -1,6 +1,6 @@
 import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
 import { t } from "../src/i18n/index.ts";
-import { account, deleteMyAccount, keepSoloResult, loadAccount, recordSoloResult, refreshProfile, retryAccount, saveEmailChoices, saveFlag, setPawnColor, signOut, startSoloBossBattle, startSoloGame, updateChatOn, verifyEmailCode } from "../src/account.ts";
+import { account, deleteMyAccount, keepSoloResult, loadAccount, recordSoloResult, refreshProfile, retryAccount, saveEmailChoices, saveFlag, savePuzzlesHidden, setPawnColor, signOut, startSoloBossBattle, startSoloGame, updateChatOn, verifyEmailCode } from "../src/account.ts";
 import { setChatOn } from "../src/chat-on.ts";
 import { clearSaid, saidNow } from "../src/said.ts";
 import { siteSignedOut } from "../src/site-gate.ts";
@@ -651,12 +651,12 @@ it("an answer without what the screen reads is a failure, never the answer (Dec
 });
 
 describe("a change the server didn't save says so (Dec 24: Settings' switches and the locker's pawn color went back without a word)", () => {
-  it("the flag, the email choices and the pawn color go back to what's stored, each with why", async () => {
+  it("the flag, the email choices, the hidden puzzles and the pawn color go back to what's stored, each with why", async () => {
     const flag = { show: true, country: "US" };
-    const SIGNED = { ...PROFILE, user: { ...PROFILE.user, signedIn: true, pawn: "white" }, flag, emails: { updates: false, offers: false } };
+    const SIGNED = { ...PROFILE, user: { ...PROFILE.user, signedIn: true, pawn: "white" }, flag, emails: { updates: false, offers: false }, puzzlesHidden: false };
     vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
       if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
-      if (init?.method === "PATCH" || path === "/api/me/flag") throw new TypeError("Failed to fetch");
+      if (init?.method === "PATCH" || path === "/api/me/flag" || path === "/api/me/puzzles") throw new TypeError("Failed to fetch");
       return Response.json(SIGNED);
     });
     await loadAccount();
@@ -669,6 +669,10 @@ describe("a change the server didn't save says so (Dec 24: Settings' switches an
     expect(account().profile?.emails?.updates).toBe(false);
     expect(saidNow()?.line).toBe(t("notices.noAnswer"));
     clearSaid();
+    await savePuzzlesHidden(true);
+    expect(account().profile?.puzzlesHidden).toBe(false);
+    expect(saidNow()?.line).toBe(t("notices.noAnswer"));
+    clearSaid();
     // (The locker has a line of its own for a pick that wasn't saved.)
     await expect(setPawnColor("black")).rejects.toThrow(t("notices.noAnswer"));
     expect(account().profile?.user.pawn).toBe("white");
diff --git a/packages/server/src/accounts.ts b/packages/server/src/accounts.ts
index 3662b112f..46df5b742 100644
--- a/packages/server/src/accounts.ts
+++ b/packages/server/src/accounts.ts
@@ -470,6 +470,8 @@ const COLUMNS: { table: string; column: string; type: string; then?: string[] }[
   // again), then the player's own pick in Settings; and 1 once they turned "Show my flag" off (NULL: on). NULL country: no flag.
   { table: "users", column: "country", type: "TEXT" },
   { table: "users", column: "flag_off", type: "INTEGER" },
+  // The search screens' puzzles (Eric, Dec 26; docs/decisions/2026-12-26-hide-puzzles-whole.md): 1 hidden, 0 shown again, NULL never chosen.
+  { table: "users", column: "puzzles_off", type: "INTEGER" },
   // What detection would have done about a resident's match (residents.ts WouldHave: "watch", "review", "pool", "ban"), done for
   // nobody (fairplay.ts recordFairPlay). NULL for anyone else's match, and for a resident's that would have done nothing.
   { table: "fairplay_matches", column: "would", type: "TEXT" },
@@ -976,6 +978,11 @@ export async function setFlag(sql: Sql, userId: string, patch: { show?: boolean;
   if (patch.country !== undefined) await sql.run("UPDATE users SET country = ? WHERE id = ?", patch.country, userId);
 }
 
+/** The search screens' puzzles, hidden or shown (POST /api/me/puzzles): users.puzzles_off, 1 hidden, 0 shown, NULL never chosen. */
+export async function setPuzzlesHidden(sql: Sql, userId: string, hidden: boolean): Promise<void> {
+  await sql.run("UPDATE users SET puzzles_off = ? WHERE id = ?", hidden ? 1 : 0, userId);
+}
+
 /** The chat's opt-in (Eric, Nov 7: off by default, "stored per account"): users.chat_on, 1 on, NULL off. */
 export async function setChatOn(sql: Sql, userId: string, on: boolean): Promise<void> {
   await sql.run("UPDATE users SET chat_on = ? WHERE id = ?", on ? 1 : null, userId);
@@ -1575,6 +1582,8 @@ export interface Profile {
    * guest's too: its account is this device's.
    */
   flag: { country: string | null; show: boolean };
+  /** The search screens' puzzles hidden (users.puzzles_off, Dec 26). Left out: never chosen, so the device's own choice from before stands. */
+  puzzlesHidden?: boolean;
   /** A chargeback's one-time message is due (payments PR 9; purchases.ts chargeback): shown once, then POST /api/buy/notice. */
   chargebackNotice?: true;
   /** A guest where sign-in is set up (Dec 2, GET /api/me): whether this device or guest has played today's 50 v 50. */
@@ -1739,6 +1748,7 @@ export async function profile(
     ...(streak ? { streak } : {}),
     chatOn,
     flag: { country, show: chatOnRow?.flag_off !== 1 },
+    ...(chatOnRow?.puzzles_off == null ? {} : { puzzlesHidden: chatOnRow.puzzles_off === 1 }),
     // (The email choices made at sign-up, Dec 2: a signed-in account's. Never made: both off, as only a recorded yes counts.)
     ...(isSignedIn(user) ? { emails: { updates: chatOnRow?.email_updates === 1, offers: chatOnRow?.email_offers === 1 } } : {}),
     ...(chatOnRow && (chatOnRow.chargebacks ?? 0) > (chatOnRow.chargeback_seen ?? 0) ? { chargebackNotice: true as const } : {}),
diff --git a/packages/server/src/api.ts b/packages/server/src/api.ts
index ed2dc2eb0..6fa6fed40 100644
--- a/packages/server/src/api.ts
+++ b/packages/server/src/api.ts
@@ -75,6 +75,7 @@ import {
   randomToken,
   recordResult,
   setChatOn,
+  setPuzzlesHidden,
   setFlag,
   setChatPicks,
   shopState,
@@ -1169,6 +1170,15 @@ export async function handleAccountApi(request: Request, env: AccountEnv, fetche
     return json({ flag: { country: cleanCountry(row?.country), show: row?.flag_off !== 1 } });
   }
 
+  // POST /api/me/puzzles {hidden}: "Hide puzzles" / "Show puzzles" on the 1 v 1 search and Auto chess's start (Eric, Dec 26: "a switch on
+  // your account"). Any account's, a guest's too.
+  if (path === "/api/me/puzzles" && request.method === "POST") {
+    const b = (await jsonBody(request)) as { hidden?: unknown } | null;
+    if (typeof b?.hidden !== "boolean") return json({ message: SERVER_LINES.nothingToChange }, 400);
+    await setPuzzlesHidden(sql, current.id, b.hidden);
+    return json({ puzzlesHidden: b.hidden });
+  }
+
   // POST /api/me/points-back {upTo}: the player read Rank Protection's notice (its OK): the give-backs paid by `upTo` (the notice's own)
   // are shown (rank-protection.ts), so one paid since still shows next time.
   if (path === "/api/me/points-back" && request.method === "POST") {
diff --git a/packages/server/src/reads.ts b/packages/server/src/reads.ts
index 8129b6808..188d5f784 100644
--- a/packages/server/src/reads.ts
+++ b/packages/server/src/reads.ts
@@ -119,6 +119,8 @@ export interface AccountRow {
   chargeback_seen: number | null;
   country: string | null;
   flag_off: number | null;
+  /** The search screens' puzzles: 1 hidden, 0 shown, null never chosen. */
+  puzzles_off: number | null;
   known: number;
   tester: number;
   /** The email typed at sign-up, while it isn't confirmed (typed-emails.ts). */
@@ -148,7 +150,7 @@ export interface AccountRow {
 }
 export const accountRow = async (sql: Sql, userId: string): Promise<AccountRow> =>
   (await sql.first<AccountRow>(
-    `SELECT u.id IS NOT NULL AS known, ${signedInSql("u.")} AS signed_in, u.chat_on, u.email_updates, u.email_offers, u.chargebacks, u.chargeback_seen, u.country, u.flag_off,
+    `SELECT u.id IS NOT NULL AS known, ${signedInSql("u.")} AS signed_in, u.chat_on, u.email_updates, u.email_offers, u.chargebacks, u.chargeback_seen, u.country, u.flag_off, u.puzzles_off,
        w.coins, w.xp, w.crates, w.crate_keys, w.boss_picks, w.boost_crates, w.boost_minutes, w.crate_bonus, c.lines, c.emoji,
        r.games, r.wins, r.losses, r.draws, r.ladder, r.peak, r.streak, r.last_at,
        (SELECT group_concat(t.part) FROM tutorials t WHERE t.user_id = me.id AND t.finished_at IS NOT NULL) AS tutorials,
diff --git a/packages/server/test/account-data.test.ts b/packages/server/test/account-data.test.ts
index 8a266eef2..a88d24061 100644
--- a/packages/server/test/account-data.test.ts
+++ b/packages/server/test/account-data.test.ts
@@ -264,7 +264,7 @@ const SCHEMA_COLUMNS: Record<string, string> = {
   trades: "id a b status version a_ready b_ready a_ok b_ok nonce created_at updated_at ended_at ended_by",
   tutorials: "user_id part started_at finished_at",
   users:
-    "id name icon email google_sub created_at last_seen rating allow_invites hide_online dnd pawn_color age_ok_at chat_on test resident test_ladder email_updates email_offers name_held country flag_off buy_band buy_band_at refund_count hold_until chargebacks closed_at closed_reason held_taps buy_notice_off chargeback_seen tower_notice_off way_in_at pass_at name_changed_at pick_name",
+    "id name icon email google_sub created_at last_seen rating allow_invites hide_online dnd pawn_color age_ok_at chat_on test resident test_ladder email_updates email_offers name_held country flag_off puzzles_off buy_band buy_band_at refund_count hold_until chargebacks closed_at closed_reason held_taps buy_notice_off chargeback_seen tower_notice_off way_in_at pass_at name_changed_at pick_name",
   wallets: "user_id coins crates crate_keys xp boss_picks boost_crates boost_minutes crate_bonus tickets",
   welcome_crates: "user_id milestone granted_at games seen_at opened_at item_id def",
 };
diff --git a/packages/server/test/hide-puzzles.test.ts b/packages/server/test/hide-puzzles.test.ts
new file mode 100644
index 000000000..e702e412c
--- /dev/null
+++ b/packages/server/test/hide-puzzles.test.ts
@@ -0,0 +1,38 @@
+import { describe, expect, it, vi } from "vitest";
+
+// (The engine server is a Container, which needs the Workers runtime: not here.)
+vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false, countRecluseNoResult: async () => undefined }));
+import { createGuest, ensureSchema, getUser, profile, setPuzzlesHidden } from "../src/accounts.ts";
+import { handleAccountApi } from "../src/api.ts";
+import { memoryDb } from "./memory-db.ts";
+
+/** "Hide puzzles" is a switch on the account (Eric, Dec 26; docs/decisions/2026-12-26-hide-puzzles-whole.md). */
+describe("the search screens' puzzles", () => {
+  it("never chosen says nothing (the device's own choice stands); hidden, then shown, each account its own", async () => {
+    const { sql, d1 } = memoryDb();
+    await ensureSchema(sql, d1);
+    const [a, b] = [(await createGuest(sql, 1)).user.id, (await createGuest(sql, 2)).user.id];
+    const read = async (id: string) => (await profile(sql, (await getUser(sql, id))!)).puzzlesHidden;
+    expect(await read(a)).toBeUndefined();
+    await setPuzzlesHidden(sql, a, true);
+    expect([await read(a), await read(b)]).toEqual([true, undefined]);
+    await setPuzzlesHidden(sql, a, false);
+    expect(await read(a)).toBe(false);
+  });
+
+  it("POST /api/me/puzzles saves it, and GET /api/me carries it on every device; anything but yes or no is refused and saves nothing", async () => {
+    const { sql, d1 } = memoryDb();
+    await ensureSchema(sql, d1);
+    const { token } = await createGuest(sql, Date.now());
+    const origin = "https://hunchess.com";
+    const call = async (path: string, body?: unknown) => {
+      const req = new Request(origin + path, { method: body ? "POST" : "GET", headers: { origin, cookie: `hc_session=${token}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
+      const res = (await handleAccountApi(req, { DB: d1 } as never, (async () => new Response("{}")) as unknown as typeof fetch))!;
+      return { status: res.status, body: (await res.json()) as { puzzlesHidden?: boolean } };
+    };
+    expect((await call("/api/me/puzzles", { hidden: "yes" })).status).toBe(400);
+    expect((await call("/api/me")).body.puzzlesHidden).toBeUndefined();
+    expect(await call("/api/me/puzzles", { hidden: true })).toEqual({ status: 200, body: { puzzlesHidden: true } });
+    expect((await call("/api/me")).body.puzzlesHidden).toBe(true);
+  });
+});
diff --git a/packages/server/test/permissions-table.ts b/packages/server/test/permissions-table.ts
index 0b097220d..017fdc12b 100644
--- a/packages/server/test/permissions-table.ts
+++ b/packages/server/test/permissions-table.ts
@@ -158,6 +158,10 @@ export const ROUTES: Row[] = [
     method: "POST", path: "/api/me/flag", who: "player", body: { show: true, country: "US" },
     fields: { show: yesNo, country: field("a country code from the list", refused([...NOT_TEXT, "", "ZZ", LONG], 400, SERVER_LINES.pickCountry)) },
   },
+  {
+    method: "POST", path: "/api/me/puzzles", who: "player", body: { hidden: true },
+    fields: { hidden: field("true or false", refused(NOT_YES_NO, 400, SERVER_LINES.nothingToChange)) },
+  },
   {
     method: "POST", path: "/api/me/points-back", who: "player", body: { upTo: 1 },
     fields: { upTo: field("the notice's number", refused(["x", {}, ["x"], TOO_BIG], 400, "Which notice?")) },
-- 
2.43.0

