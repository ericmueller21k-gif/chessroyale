From 18115fe9de3d3b8fb64ccfe01cc44009f1287201 Mon Sep 17 00:00:00 2001
From: Claude <noreply@anthropic.com>
Date: Sat, 26 Dec 2026 05:52:40 +0000
Subject: [PATCH] A cut player's reward card: home's own look, when they left,
 and kept a week

Claude-Session: https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
---
 docs/areas/crowd.md                           |  4 +-
 .../2026-12-26-cut-player-rewards.md          |  4 +-
 e2e/resign.spec.ts                            | 11 +++++-
 packages/app/src/account.ts                   |  4 +-
 packages/app/src/components/RewardBox.tsx     | 11 ++++--
 packages/app/src/cut-reward.ts                | 22 +++++++----
 packages/app/src/i18n/results/en.json         |  1 +
 packages/app/src/styles.css                   | 37 +++++++++++++++++++
 packages/core/src/settings.ts                 |  7 ++--
 packages/server/src/api.ts                    |  4 +-
 packages/server/src/xp.ts                     |  8 ++--
 packages/server/test/xp.test.ts               |  7 +++-
 12 files changed, 93 insertions(+), 27 deletions(-)

diff --git a/docs/areas/crowd.md b/docs/areas/crowd.md
index 9da86c3e7..32f139853 100644
--- a/docs/areas/crowd.md
+++ b/docs/areas/crowd.md
@@ -375,8 +375,8 @@ The bosses' rules are on [bosses.md](bosses.md), the judge on [engine.md](engine
   - **Away:** gone longer than `LEAVING.awayMs` (120 s) is resigning (`sweepAway`); in 50 v 50 so is the 4th miss in a game (the AFK rule, above); a move locks once everyone still
     here has moved (`roundDone`). Nobody left: the match ends at once and the lobby closes (`wrapUpIfEmpty`).
   - **Cut, then gone (Dec 26, [2026-12-26-cut-player-rewards.md](../decisions/2026-12-26-cut-player-rewards.md)):** they're paid with everyone at the match's end. Leave notes the match on the device
-    (`cut-reward.ts`), and home asks `/api/xp` for it (`CUT_REWARD`: 10 s after they left, then once a minute, only in view with nothing over it) and shows it once: the reward card
-    with their place, XP and coins (`CutRewardCard`, RewardBox.tsx), one of home's pop-ups ([hub.md](hub.md)). Nothing paid: no card. Guards: `e2e/resign.spec.ts`, "cut from an online 50 v 50 …" and "a cut 50 v 50's reward on home …".
+    (`cut-reward.ts`), and home asks `/api/xp` for it (`CUT_REWARD`: 10 s after they left, then once a minute, only in view with nothing over it; after 3 hours once each time the app opens, for a week) and shows it once: the reward card
+    in home's look with when they left, their place, XP and coins (`CutRewardCard`, RewardBox.tsx), one of home's pop-ups ([hub.md](hub.md)). Nothing paid: no card. Guards: `e2e/resign.spec.ts`, "cut from an online 50 v 50 …" and "a cut 50 v 50's reward on home …".
 - **The 50 v 50 rework (Eric, Nov 16; `notes/designs/crowd-rework.md` on `design/crowd-rework`): every 50 v 50 plays it since
   step C2** (`CROWD_SETTINGS` takes `CROWD_REWORK`; docs/decisions/2026-11-16-crowd-rework-core.md and
   2026-11-16-crowd-rework-runner.md). Where it differs from the older paragraphs on this page (the endings, the top-3 draw and its
diff --git a/docs/decisions/2026-12-26-cut-player-rewards.md b/docs/decisions/2026-12-26-cut-player-rewards.md
index 6d3f2a42e..e609e74f7 100644
--- a/docs/decisions/2026-12-26-cut-player-rewards.md
+++ b/docs/decisions/2026-12-26-cut-player-rewards.md
@@ -5,6 +5,8 @@ Found by walking the game as a new player: 98 of 100 are cut, most leave, and th
 - **Leave notes the match on the device; home shows its reward in one pop-up once it's paid:** the end page's reward card with your place, the
   XP and the coins, and OK. One of home's pop-ups, so it keeps their rules: one a visit, and never over an invite or a window you opened.
 - **It asks `/api/xp` 10 s after you left, then once a minute**, only with home in view and clear: 30 requests at most over a match, about 30 minutes.
-- **The device keeps it 3 hours, not a day:** the server answers for 2 hours after a match ends.
+- **Home's own look, and the time you left (Eric, Dec 26: "This one doesn't need to be blue"; "maybe if there was an ID or like a time or something
+  when they left, so they're not confused if they come back like a day later"):** the time and the day, no ID, since a player sees a match's ID nowhere else.
+- **Kept a week:** the app says how long ago you left (`ago`), and the server looks that far back. After 3 hours it asks once each time the app opens.
 - **A match that paid nothing shows nothing.** So the confirm says "anything you earned".
 - Only 50 v 50. A raid's and Squads' leavers are as they were.
diff --git a/e2e/resign.spec.ts b/e2e/resign.spec.ts
index 8f39aae88..577184f06 100644
--- a/e2e/resign.spec.ts
+++ b/e2e/resign.spec.ts
@@ -328,7 +328,7 @@ test("cut from an online 50 v 50, then Leave: the confirm says what you earned c
   await expect(card).toBeVisible({ timeout: 30_000 });
   await expect(card).toContainText(`You finished ${place}.`);
   await expect(card).toContainText(/You earned [\d,]+ XP and \d+ coins?\./);
-  await expect(card.getByRole("button")).toHaveText(["▶ OK"]);
+  await expect(card.getByRole("button")).toHaveText(["OK"]);
   await card.getByRole("button", { name: "OK" }).click();
   await expect(card).toHaveCount(0);
 });
@@ -339,7 +339,7 @@ test("a cut 50 v 50's reward on home: asked for until it's there, never over a w
   const left = (at: number) => page.evaluate((c) => localStorage.setItem("hunchess.cutLeave", JSON.stringify(c)), { code: "ABCDE", place: 84, of: 100, at });
   let paid = false;
   let asks = 0;
-  await page.route("**/api/xp?game=ABCDE", (r) => {
+  await page.route("**/api/xp?game=ABCDE*", (r) => {
     asks++;
     const rewards = { crate: "winter-1", daily: 1, crates: 0, keys: 1, bossPicks: 0, levels: [2] };
     return r.fulfill({ json: { xp: paid ? { before: 400, after: 720, levelBefore: 1, levelAfter: 2, parts: [{ label: "12 min", xp: 120 }, { label: "Daily reward", xp: 200 }], rewards } : null } });
@@ -361,6 +361,7 @@ test("a cut 50 v 50's reward on home: asked for until it's there, never over a w
   expect(asks, "never asked under a window").toBe(1);
   await page.keyboard.press("Escape");
   await expect(card).toBeVisible({ timeout: 15_000 });
+  await expect(card).toContainText(/You left this match at \d+:\d\d [AP]M on [A-Z][a-z]{2} \d+\./);
   await expect(card).toContainText("You finished 84th of 100.");
   await expect(card).toContainText("You earned 320 XP.");
   await card.getByRole("button", { name: "OK" }).click();
@@ -371,4 +372,10 @@ test("a cut 50 v 50's reward on home: asked for until it's there, never over a w
   await page.waitForTimeout(1_500);
   await expect(card).toHaveCount(0);
   expect(asks).toBe(2);
+  // Back two days later (Eric, Dec 26): told then, with the day it was left.
+  const at = Date.now() - 2 * 86_400_000;
+  const day = await page.evaluate((x) => new Date(x).toLocaleString("en-US", { month: "short", day: "numeric" }), at);
+  await left(at);
+  await page.reload();
+  await expect(card).toContainText(`on ${day}.`, { timeout: 15_000 });
 });
diff --git a/packages/app/src/account.ts b/packages/app/src/account.ts
index 06ddd51f6..49a9a0ce2 100644
--- a/packages/app/src/account.ts
+++ b/packages/app/src/account.ts
@@ -2032,8 +2032,8 @@ async function sendUnsentResult(waitPosted = false): Promise<void> {
  * Your XP from an online game (its lobby's code), once its room has written it (null until then), and a 50 v 50's or Squads' rank
  * beside it (missing: none, or not written yet).
  */
-export async function onlineGameXp(code: string): Promise<{ xp: XpGrant | null; rank?: ModeRankResult }> {
-  return api<{ xp: XpGrant | null; rank?: ModeRankResult }>(`/api/xp?game=${encodeURIComponent(code)}`);
+export async function onlineGameXp(code: string, ago?: number): Promise<{ xp: XpGrant | null; rank?: ModeRankResult }> {
+  return api<{ xp: XpGrant | null; rank?: ModeRankResult }>(`/api/xp?game=${encodeURIComponent(code)}${ago === undefined ? "" : `&ago=${ago}`}`);
 }
 
 /** The test switch ?xp=<n> (test servers only, since Nov 9: review of #574 M1): sets your XP, then your profile again. */
diff --git a/packages/app/src/components/RewardBox.tsx b/packages/app/src/components/RewardBox.tsx
index 7dd55260f..faf045bfe 100644
--- a/packages/app/src/components/RewardBox.tsx
+++ b/packages/app/src/components/RewardBox.tsx
@@ -1,4 +1,4 @@
-import { t, told } from "../i18n/index.ts";
+import { clockLocale, t, told } from "../i18n/index.ts";
 import { rewardWords, streakWords, waitWords } from "../reward-words.ts";
 import type { JSX } from "preact";
 import { useLayoutEffect, useRef, useState } from "preact/hooks";
@@ -57,7 +57,7 @@ function forEndScreen(r: XpRewards): XpRewards | null {
  * `cut`: on home, for a 50 v 50 you were cut from and left (Dec 26, cut-reward.ts). There's no end screen under it, so the card says the
  * match is over, your place, the XP and the coins too, and it's there with no crate or key; its one button is OK, which closes it (`onClose`).
  */
-export function RewardBox({ xp, endScreen = false, cut, onClose }: { xp: XpGrant; endScreen?: boolean; cut?: Pick<CutReward, "place" | "of">; onClose?: () => void }) {
+export function RewardBox({ xp, endScreen = false, cut, onClose }: { xp: XpGrant; endScreen?: boolean; cut?: Pick<CutReward, "place" | "of" | "at">; onClose?: () => void }) {
   const shown = (xp.rewards ? (endScreen ? forEndScreen(xp.rewards) : xp.rewards) : null) ?? (cut ? NOTHING : null);
   const [open, setOpen] = useState(() => (!!cut || hasRewards(shown)) && !seen.has(xp));
   /** "Go to inventory" tapped: the card gives way to the inventory layer, which closes back to this screen. */
@@ -111,6 +111,7 @@ export function RewardBox({ xp, endScreen = false, cut, onClose }: { xp: XpGrant
   // (Something went into your inventory: the daily's crate, a level's, a quest's or its drop.)
   const kept = r.daily > 0 || r.crates > 0 || r.keys > 0 || r.bossPicks > 0 || done.length > 0;
   const paid = paidBy(xp);
+  const leftAt = (as: Intl.DateTimeFormatOptions) => (cut ? new Date(cut.at).toLocaleString(clockLocale(), as) : "");
   const title = cut
     ? t("results.cutTitle")
     : drops.boost
@@ -132,8 +133,9 @@ export function RewardBox({ xp, endScreen = false, cut, onClose }: { xp: XpGrant
   };
   return (
     <div class="locker-dialog-back reward-veil" onClick={close}>
-      <div class="ff-window locker-dialog reward-card" role="dialog" aria-modal="true" aria-label={title} data-testid="reward-box" onClick={(e) => e.stopPropagation()}>
+      <div class={`ff-window locker-dialog reward-card${cut ? " reward-home" : ""}`} role="dialog" aria-modal="true" aria-label={title} data-testid="reward-box" onClick={(e) => e.stopPropagation()}>
         <h2 class="ff-title reward-title">{title}</h2>
+        {cut && <p class="reward-left">{t("results.cutLeft", { time: leftAt({ hour: "numeric", minute: "2-digit" }), date: leftAt({ month: "short", day: "numeric" }) })}</p>}
         <span class="reward-art">
           {crates > 0 && (
             <span class="reward-thing" data-thing="crates">
@@ -196,7 +198,8 @@ export function RewardBox({ xp, endScreen = false, cut, onClose }: { xp: XpGrant
         </span>
         <div class="locker-dialog-actions">
           <button type="button" class="ff-button small" ref={ok} onClick={close}>
-            ▶ {t("results.ok")}
+            {cut ? "" : "▶ "}
+            {t("results.ok")}
           </button>
           {!cut && (
             <button type="button" class="ff-button small reward-inventory" onClick={toInventory}>
diff --git a/packages/app/src/cut-reward.ts b/packages/app/src/cut-reward.ts
index 506c80d5a..87876d4f6 100644
--- a/packages/app/src/cut-reward.ts
+++ b/packages/app/src/cut-reward.ts
@@ -33,7 +33,7 @@ export function cutLeave(now = Date.now()): CutLeave | null {
   try {
     const c = JSON.parse(localStorage.getItem(KEY) ?? "null") as CutLeave | null;
     if (!c) return null;
-    if (typeof c.code === "string" && typeof c.at === "number" && now - c.at < CUT_REWARD.keepHours * 3_600_000) return c;
+    if (typeof c.code === "string" && typeof c.at === "number" && now - c.at < CUT_REWARD.keepDays * 86_400_000) return c;
     localStorage.removeItem(KEY);
   } catch {
     // (Unreadable, or no storage: none.)
@@ -50,9 +50,10 @@ function takeCutLeave(c: CutLeave): boolean {
 
 /** When this page last asked for the match it's about, so coming and going on home never asks sooner. */
 let asked: { of: number; at: number } | null = null;
-/** How long until the next ask: a first one soon after you left (a match nobody is left in ends at once), then one every `askMs`. */
-export const nextAskIn = (c: CutLeave, last: { of: number; at: number } | null, now = Date.now()): number =>
-  Math.max(0, (last?.of === c.at ? last.at + CUT_REWARD.askMs : c.at + CUT_REWARD.firstAskMs) - now);
+/** How long until the next ask: a first one soon after you left (a match nobody is left in ends at once), then one every `askMs`. Null: no
+ * more on this page (the match is long over, and it has been asked for). */
+export const nextAskIn = (c: CutLeave, last: { of: number; at: number } | null, now = Date.now()): number | null =>
+  last?.of !== c.at ? Math.max(0, c.at + CUT_REWARD.firstAskMs - now) : now - c.at > CUT_REWARD.overHours * 3_600_000 ? null : Math.max(0, last.at + CUT_REWARD.askMs - now);
 
 /** The XP and the coins a grant paid. */
 export const paidBy = (x: XpGrant): { xp: number; coins: number } => ({
@@ -64,6 +65,8 @@ export interface CutReward {
   xp: XpGrant;
   place: number | null;
   of: number;
+  /** When you left it: the card says so. */
+  at: number;
 }
 
 /**
@@ -78,11 +81,16 @@ export function useCutReward(clear: boolean): { reward: CutReward | null; close:
     let over = false;
     const wait = () => {
       const c = cutLeave();
-      if (c && !over) timer = setTimeout(() => void ask(c), nextAskIn(c, asked));
+      const ms = c && !over ? nextAskIn(c, asked) : null;
+      if (c && ms !== null) timer = setTimeout(() => void ask(c), ms);
     };
     const ask = async (c: CutLeave) => {
+      if (document.hidden) {
+        timer = setTimeout(() => void ask(c), CUT_REWARD.askMs);
+        return;
+      }
       asked = { of: c.at, at: Date.now() };
-      const xp = document.hidden ? null : (await onlineGameXp(c.code).catch(() => null))?.xp;
+      const xp = (await onlineGameXp(c.code, Date.now() - c.at).catch(() => null))?.xp;
       if (over) return;
       if (!xp) return wait();
       // (Something else came up while it asked: it stays due.)
@@ -92,7 +100,7 @@ export function useCutReward(clear: boolean): { reward: CutReward | null; close:
       const paid = paidBy(xp);
       if (!paid.xp && !paid.coins && !hasRewards(xp.rewards)) return;
       takePopup("cut");
-      setReward({ xp, place: c.place, of: c.of });
+      setReward({ xp, place: c.place, of: c.of, at: c.at });
     };
     wait();
     return () => {
diff --git a/packages/app/src/i18n/results/en.json b/packages/app/src/i18n/results/en.json
index b22d36654..ee5533d6b 100644
--- a/packages/app/src/i18n/results/en.json
+++ b/packages/app/src/i18n/results/en.json
@@ -176,6 +176,7 @@
   "results.questDone": "Quest done!",
   "results.questsDone": "Quests done!",
   "results.cutTitle": "50 v 50 finished",
+  "results.cutLeft": "You left this match at {time} on {date}.",
   "results.cutPlace": "You finished {place} of {of}.",
   "results.cutEarned": "You earned {xp} XP and {coins} {coins|coin|coins}.",
   "results.cutEarnedXp": "You earned {xp} XP.",
diff --git a/packages/app/src/styles.css b/packages/app/src/styles.css
index 351147d1a..f0799a388 100644
--- a/packages/app/src/styles.css
+++ b/packages/app/src/styles.css
@@ -9883,6 +9883,43 @@ body:has(.gk-command) > .dk-plus {
   font-size: 13px;
   color: #c7d2fe;
 }
+/* Home's card for a 50 v 50 you left after a cut (Eric, Dec 26: "This one doesn't need to be blue"): one of home's own cards, light or dark
+   with the page, with home's gold button. */
+.reward-home {
+  color: var(--fd-text);
+  background: var(--fd-panel);
+  border: 2px solid var(--fd-gold);
+  border-radius: 16px;
+  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
+}
+.reward-home .reward-title {
+  font-family: "Archivo Black", system-ui, sans-serif;
+  font-size: 22px;
+  letter-spacing: 0;
+  color: var(--fd-text);
+  text-shadow: none;
+}
+.reward-home .reward-left {
+  margin: -4px 0 2px;
+  font-size: 13px;
+  color: var(--fd-sub);
+}
+.reward-home .reward-count {
+  text-shadow: none;
+}
+.reward-home .reward-kept {
+  color: var(--fd-sub);
+}
+.reward-home .ff-button {
+  font-family: "Archivo Black", system-ui, sans-serif;
+  font-size: 15px;
+  color: var(--fd-gold-ink);
+  text-shadow: none;
+  background: var(--fd-gold);
+  border: 0;
+  border-radius: 12px;
+  box-shadow: none;
+}
 /* A page as a layer (components/PageLayer.tsx, Nov 22). Your inventory: the shop page itself, in its own frame, over whatever you're on:
    the whole window but a maintenance banner (where the page starts too), opaque, scrolling inside itself (nothing under it scrolls),
    above the screens' sheets and the reward card. On a computer its column is the page's: the frame's middle one, the sides empty. */
diff --git a/packages/core/src/settings.ts b/packages/core/src/settings.ts
index a3b527591..bfcd5f6f2 100644
--- a/packages/core/src/settings.ts
+++ b/packages/core/src/settings.ts
@@ -7154,10 +7154,11 @@ export const BOSS_TOKENS = {
  * A player cut from a 50 v 50 who left is told on home what they earned, once the match has ended and paid them (Dec 26; the app's
  * cut-reward.ts). Home asks `GET /api/xp` first `firstAskMs` after they left (a match with nobody left in it ends at once), then every
  * `askMs`, only while home is in view with nothing over it: the first cut is at move 14 and a match can go to move 60 at up to 20 s a turn,
- * so about 30 minutes, 30 requests at most, and one or two for someone who comes back later. `keepHours`: how long the device keeps the
- * match: that and the 2 hours after its end that the server answers for (server/xp.ts ASK_WITHIN_MS).
+ * so about 30 minutes, 30 requests at most, and one or two for someone who comes back later. Past `overHours` the
+ * match is long over: one ask each time the app opens. `keepDays`: how long the device keeps the match and the server answers for it
+ * (server/xp.ts askWithin), so someone who comes back days later is told too (Eric, Dec 26: "if they come back like a day later").
  */
-export const CUT_REWARD = { firstAskMs: 10_000, askMs: 60_000, keepHours: 3 } as const;
+export const CUT_REWARD = { firstAskMs: 10_000, askMs: 60_000, overHours: 3, keepDays: 7 } as const;
 
 /**
  * XP and levels (Eric, Nov 9; the approved design, notes/briefs/design-xp-quests.md v2; docs/decisions/2026-11-09-xp-*.md; core's
diff --git a/packages/server/src/api.ts b/packages/server/src/api.ts
index ed2dc2eb0..3a28bd704 100644
--- a/packages/server/src/api.ts
+++ b/packages/server/src/api.ts
@@ -24,7 +24,7 @@ import { THROWAWAY_LINE, newThrowaway } from "./throwaway-emails.ts";
 import { joinTester } from "./testers.ts";
 import { pickBossCrate } from "./rewards.ts";
 import { openBoostCrate } from "./coin-boost.ts";
-import { ASK_WITHIN_MS, SOLO_TESTED, abandonSoloGame, endSoloGame, forfeitSoloGame, gameXpOf, grantXp, markSoloGame, setTestXp, soloGameKey, soloGameOpen, soloModeOf, soloRealOf, soloStaleBefore, startSoloGame } from "./xp.ts";
+import { ASK_WITHIN_MS, askWithin, SOLO_TESTED, abandonSoloGame, endSoloGame, forfeitSoloGame, gameXpOf, grantXp, markSoloGame, setTestXp, soloGameKey, soloGameOpen, soloModeOf, soloRealOf, soloStaleBefore, startSoloGame } from "./xp.ts";
 import { accountRow, busyAnswer, orElse, overloaded } from "./reads.ts";
 import { checkSoloLog, type SoloMode } from "@chessroyale/chess";
 import { gameRankOf, modeRanksOn } from "./mode-ranks.ts";
@@ -1677,7 +1677,7 @@ export async function handleAccountApi(request: Request, env: AccountEnv, fetche
     // mode's rank is recorded.)
     const game = url.searchParams.get("game");
     const on = (mode: RankMode) => modeRanksOn(env, mode, now);
-    const [xp, rank] = await Promise.all([gameXpOf(sql, current.id, game, now), on("crowd") || on("squads") ? gameRankOf(sql, current.id, game, now - ASK_WITHIN_MS, now, on) : null]);
+    const [xp, rank] = await Promise.all([gameXpOf(sql, current.id, game, now, askWithin(url.searchParams.get("ago"))), on("crowd") || on("squads") ? gameRankOf(sql, current.id, game, now - ASK_WITHIN_MS, now, on) : null]);
     return json({ xp, ...(rank ? { rank } : {}) });
   }
   if (path === "/api/xp/test" && request.method === "POST") {
diff --git a/packages/server/src/xp.ts b/packages/server/src/xp.ts
index 4e3a5ed64..84af32d7d 100644
--- a/packages/server/src/xp.ts
+++ b/packages/server/src/xp.ts
@@ -1,4 +1,4 @@
-import { BOSS_TIERS, SOLO_ABANDON, SOLO_PAY, XP, XP_DAILY, XP_ROOM_LIMIT, XP_SOLO_LIMIT, bossDef, gameCoins, gameXp, isXpNone, levelOf, questPartLabel, readPlayCoins, readRewards, xpDayStart, xpGrant, xpParts, type CoinResult, type PlayCoins, type QuestGame, type SoloPay, type XpFacts, type XpGrant, type XpNone, type XpPart } from "@chessroyale/core";
+import { BOSS_TIERS, CUT_REWARD, SOLO_ABANDON, SOLO_PAY, XP, XP_DAILY, XP_ROOM_LIMIT, XP_SOLO_LIMIT, bossDef, gameCoins, gameXp, isXpNone, levelOf, questPartLabel, readPlayCoins, readRewards, xpDayStart, xpGrant, xpParts, type CoinResult, type PlayCoins, type QuestGame, type SoloPay, type XpFacts, type XpGrant, type XpNone, type XpPart } from "@chessroyale/core";
 import type { SoloMode } from "@chessroyale/chess";
 import type { Sql, Stmt } from "./accounts.ts";
 import { ABANDONED_BOSS_BATTLE, bossLevelOf } from "./fairplay-bosses.ts";
@@ -587,15 +587,17 @@ export function xpFromRow(r: { xp_before: number | null; xp_parts: string | null
 
 /** How long a result screen may ask for its game's XP. */
 export const ASK_WITHIN_MS = 2 * 3_600_000;
+/** How far back an ask for an online game's XP looks: that, or for a 50 v 50 left after a cut (`ago`, how long ago you left it), since you left, `CUT_REWARD.keepDays` at most. */
+export const askWithin = (ago: string | null): number => Math.min(CUT_REWARD.keepDays * 86_400_000, Math.max(ASK_WITHIN_MS, Number(ago) || 0));
 
 /** Your XP from an online game (its lobby's code), as its result row keeps it: the result screen asks. Null: not written yet. */
-export async function gameXpOf(sql: Sql, userId: string, code: unknown, now: number): Promise<XpGrant | null> {
+export async function gameXpOf(sql: Sql, userId: string, code: unknown, now: number, within = ASK_WITHIN_MS): Promise<XpGrant | null> {
   if (typeof code !== "string" || !/^[A-Z2-9]{5}$/.test(code)) return null;
   const row = await sql.first<{ xp_before: number | null; xp_parts: string | null; xp_none: string | null; xp_rewards: string | null; coins: string | null }>(
     "SELECT xp_before, xp_parts, xp_none, xp_rewards, coins FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at > ? ORDER BY played_at DESC, id DESC LIMIT 1",
     userId,
     code,
-    now - ASK_WITHIN_MS,
+    now - within,
   );
   return row ? xpFromRow(row) : null;
 }
diff --git a/packages/server/test/xp.test.ts b/packages/server/test/xp.test.ts
index 58c946095..8d8169ae7 100644
--- a/packages/server/test/xp.test.ts
+++ b/packages/server/test/xp.test.ts
@@ -3,7 +3,7 @@ import { XP, coinStripView, readPlayCoins, xpDayStart } from "@chessroyale/core"
 import { createGuest, ensureSchema, profile, publicProfile, recordResult, signInWithIdentity, type Sql } from "../src/accounts.ts";
 import { accountDownload, deleteAccount } from "../src/account-data.ts";
 import { ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
-import { endSoloGame, gameXpOf, grantXp, setTestXp, startSoloGame, xpOf, type XpGame } from "../src/xp.ts";
+import { askWithin, endSoloGame, gameXpOf, grantXp, setTestXp, startSoloGame, xpOf, type XpGame } from "../src/xp.ts";
 import { writeResult, type SaveContext } from "../src/lobby-do.ts";
 import { newLobbyRecord, type LobbyRecord, type PendingResult } from "../src/lobby.ts";
 import { memoryDb } from "./memory-db.ts";
@@ -294,6 +294,11 @@ describe("where the XP is kept", () => {
     await recordResult(sql, ann.id, { mode: "crowd", online: true, placement: 1, players: 100, lobby: "ABCDE", playMs: 12 * MIN, moves: 14, xp }, T0);
     expect(await gameXpOf(sql, ann.id, "ABCDE", T0 + 5_000)).toEqual(xp);
     expect(await gameXpOf(sql, bo.id, "ABCDE", T0)).toBeNull();
+    // (A 50 v 50 left after a cut is asked for up to a week later, Dec 26; the end page's ask still looks 2 hours back.)
+    const DAY = 86_400_000;
+    expect(await gameXpOf(sql, ann.id, "ABCDE", T0 + 2 * DAY, askWithin(null))).toBeNull();
+    expect(await gameXpOf(sql, ann.id, "ABCDE", T0 + 2 * DAY, askWithin(String(2 * DAY + 60_000)))).toEqual(xp);
+    expect([askWithin("x"), askWithin("-5"), askWithin("1e15")]).toEqual([2 * 3_600_000, 2 * 3_600_000, 7 * DAY]);
     expect(await gameXpOf(sql, ann.id, "ABCDE", T0 + 3 * 3_600_000)).toBeNull();
     expect(await gameXpOf(sql, ann.id, "nope", T0)).toBeNull();
     const none = await grantXp(sql, ann.id, game("lobby:FGHJK:1", {}, { abandoned: true }));
-- 
2.43.0

