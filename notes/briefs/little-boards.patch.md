From 01a365dbf05e6c083b4196f2d8d401ed1d11355a Mon Sep 17 00:00:00 2001
From: Claude <noreply@anthropic.com>
Date: Sat, 26 Dec 2026 20:15:11 +0000
Subject: [PATCH] Squads' little boards stop overlapping; the 1 v 1 tutorial's
 vote lands in the middle; "your champion"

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

