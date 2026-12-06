# Audit pass 3 (Neon, "HunChess Pre-Launch Code Audit — Pass 3+", Eric's Drive): triage, Dec 4

Read at main ec334540 by the auditor; each item checked here against origin/main 03405791 (Dec 4, after #1250). Sorted for a launch in
about 30 days (Eric, Dec 4): must fix before launch / should fix soon / a slow week / skip. Doc: Drive id 14pC1CH7_3ZmgevaGXw-7gcAQ99LssqB5J3Q7kySgIrs
(the text extracted to the scratchpad's p3/audit.md; re-read it for new pages: last modified 23:27Z). Items 1-37 cover bundles 3-1 to 3-4;
3-5 (screens) and 3-6 (settings) were not in the doc yet.

Counts (items 1-49, Dec 5 00:50): must 17, should 19, slow week 11, fixed or skip 2. Items 38-49 (pass 3-5, board and town) added Dec 5.

## Must fix before launch (4 helper jobs)

**A. Rules and money, pure functions** (Opus xhigh, full lane: odds and wallets):
- 10 `dayStreak` (core/streak.ts) forgives the newest miss walking back, so a second miss inside a week truncates the streak instead of
  ending it: play 2 days, skip 1, repeat, and the streak reads 3,4,3,4…, paying the Day 3 crate key every 3 days (a daily player: every 7).
  Confirmed by hand on main. Fix: decide forgiveness oldest-first. bestStreak shares the rule: check it too.
- 11 `swissStandings` (core/weekly-cup.ts:474) puts head-to-head inside the sort comparator: a 3-way tie on every tiebreak sorts by input
  order (non-transitive), deciding the Weekly Cup's 1st place, coins and secret chest. Fix: group exact ties, head-to-head only inside a
  group where all met; otherwise a shared place.
- 8 `spendPlan` (core/payments.ts:68) throws past `PAYMENTS.maxDraws` (20, not 500 as the auditor guessed) purchases drawn on: a player with
  more than 20 part-spent coin packs gets a 500 on any big spend and can't use paid coins. Fix: spendGuard without one SQL parameter set
  per purchase (one json_each parameter), no throw.
- 6 `applyRound` (core/match.ts:535) calls `allowedMs(p, settings)` without the move: every move's think time clamps to move 1's clock
  (bank and the think-time tiebreak off when the clock changes by move or Extra Time). One argument.
- 17 Squads `moveCutoffs` (chess/squads/match.ts:732): when a teammate's board drains the bank before this board's own free time ends,
  this board is cut at the drain time, so a move made inside its guaranteed free time counts as a miss and a Time Chip is wasted. Fix:
  floor the cut at the board's own freeMs (the auditor's 3 lines), with a test.

**B. Battle Tower floors with 2-3 bosses** (Opus high, boss lane):
- 22 Chub & Chirp have no `followMove`: an ally boss stepping on a carrot leaves it unpulled and the crowd's next move credits it to the
  crowd; the crowd also gets 2-3x race moves. Fix: `followMove` → `carrotBattle.afterHisMove`; `standingOn` checks the piece's color.
- 23 Dash's Scramble Rush warns, then never starts when another boss is in focus (runner `dueStep("crowdTurn")` polls only the focused
  boss), and it's used up. Fix: scan every boss for a due crowdTurn step (as crowdPick already does).
- 24 Big Boy `bounceDue` uses `warnAt === crowdMoves` (bigboy.ts:279; every other boss `<=`): with Folio's Revision taking that turn,
  Big Bounce deadlocks for the floor. One character.
- 25 (part) Hollow's `applyExtraMove("")` skips the earned extra move; fall back to a seeded quiet move like Dash and Hopper.

**C. App: small player-facing bugs** (Opus high, targeted lane):
- 29 `loadAccount` (app/account.ts): the stale first load's catch writes "offline" over a later successful sign-in (no `load !== loads`
  check after the awaits). Guard every set.
- 30 service worker (app/sw-template.js ~210-240): the Maia and music caches keep a 200 text/html page (mid-deploy, Access) forever on
  that device; add `!isPage(res)` and `.catch` on the puts.
- 31 `goHome` (App.tsx:2248) doesn't clear Auto Chess, Colosseum or watching: a spectator socket stays open through a cup game and Home
  lands back in Auto Chess. Clear them (dispose the watch session).
- 36 `DuelQueue.start` (app/duel.ts ~942): cancelled while the first ask is out and that ask comes back already paired (`code`, no ticket):
  the game is dropped silently, aborts, and charges a ranked dodge. Join it or tell the server.

**D. Cosmetics from the server, never the device** (Opus xhigh, full lane):
- 4 and 32.4: Squads lobby (`squads-do.ts:480`), Squads/boss/tower/50 v 50 parties (`squads-party.ts:334,358,468`, `squads-do.ts:698`)
  and the Lobby hello (`lobby-do.ts:831`) take `msg.look` from the device: `cleanLook` checks the item exists, never that you own it, so a
  modified app shows any item to everyone. Load the look from the locker on connect (as ranked 1 v 1's `duelEntrant` does); a "look"
  update re-reads it. Before paid coins go live.

**E. Board and town** (pass 3-5; Opus high, targeted lane; frames by eye: `npm run frames:boss`, the town's own):
- 38 `GLCtx.quads` (app/town/paint-gl.ts ~2120) hoists `const poly = this.poly` before the loop; `clipPoly` swaps the buffers on an
  odd-edge reject, so later clipped ground quads read stale vertices: broken ground at the screen's edges. Read it inside the branch.
- 39 OwnBoard's promotion picker never clears when the position or `interactive` changes, and has no cancel: stuck over later turns, a
  later tap plays a stale move. Clear on [fen, interactive]; a tap outside or Escape cancels.
- 44 Town.tsx:2282 the ResizeObserver draws while loading, in a building entered directly, or paused: "town: the roof … isn't baked"
  throws (iOS address bar, the keyboard for town chat). Gate it as the frame loop is gated.
- 45 music.ts / sound.ts: a forgotten theme's in-flight decode is stored back (sound.ts:68), `loadTheme` decodes the loop after the
  battle ended, `roomMusicLoad` / `b.next` overwrite without forgetting: about 45 MB a theme kept on a phone. Store only while still
  wanted; forget what's overwritten.

## Should fix soon (within the 30 days if the must list is done; else just after launch)
- 1, 2: 50 v 50 ranks clamp a lone finisher (1st) to 0 RP; 50 v 50 and Squads seed from the farmable account rating. Both modes are off
  (`MODE_RANKS_LIVE` false): fix before either is turned on.
- 3, 12, 16, 32.2-3: solo results are the device's word by design (pays no coins; docs/areas/battle-tower.md), but `tower`, `bossLevel`
  and the log's boards can be forged for quest crates (capped per day) and The Stranger's unlock; free leaves by client move count. Bind
  tower/boss on the solo start, time free leaves on the server, forbid mid-game bases in 50 v 50.
- 15: the "Critical" UCI injection is already stopped by the engine container's own strict FEN/UCI regexes (engine/server.mjs:116-136).
  Add the same move check in the Worker and the stricter `stockfishRefuses` as hardening.
- 19 multi-boss view repeats events N+1 times; 33 `SoloMatch.keep` stringifies the whole match on every emit (phone lag in a kept raid).
- 20b a mid-game "random" restart keeps Normal's streak delay (20a: multi-board Classic, shelved: skip).
- 25 (rest): host-answered boss powers (Puddles "none", Wrangler lineups, Big Boy/Folio ""); 27 Chandy queenShot / Grex burn without the
  stalemate, en passant and promotion guards Birdie has (a shared helper).
- 32.1 self-reported nps picks judges (ties to #1249's judge verify-after).
- 34 `NetMatch.dispose` leaks the scout search and look-away listeners; crossCheck false positives after a recheck.
- 5 (rest): `buyItem` doesn't check `shopOffersPack` (retired packs already refused since Dec 3).
- Town and board lag/memory (pass 3-5): 40 `houseHit` reads pixels on a tap (pre-cut a mask as props do), 41 OwnBoard resets the pending
  move on a new `arrows` array and builds a Chess per render, 42 frame-loop allocations (drawRing's colors flushing the cache,
  tableStates, paintBoard sorts, full-map BFS), 46 departed visitors' riders and looks never released, `playing` never counts down, 47
  TownScreen's unmount skips `clearTowerTimers` (a visibilitychange listener, polling after leaving), 48 every synthesized sound
  allocates and copies a fresh AudioBuffer.

## A slow week
7 (a miss scores as the worst real pick: Eric's rule as written; it can carry that pick's streak bonus), 9, 14, 21, 28 (duplicated hash and
weighted-pick helpers, hot-loop allocations), 18 (the code already notes the stray handshake as harmless), 26 (Chandy's lockOrder
allocations), 35 (`cameBack` doesn't shift frozen windows), 43 and 49 (town edge cases: ride trails under a turned camera, stale name widths, wrapI on rows, step bursts, unchecked splices, context-restore failure; sound.ts and Town.tsx small ones), 37 (image cache version, per-render effects, tower `settling` map, match chat
sends local mutes only, duplicated fetch/socket loops).

## Fixed or skip
- 5: retired chat packs are refused since Dec 3 (accounts.ts:1880). `SHOP_FREE = true` is a launch switch, with `PAYMENTS.live`.
- 13: `tradeable` checks one id: no trading exists; check it when trading is built.

## Launch switches (Eric's, not code)
`SHOP_FREE` off and `PAYMENTS.live` on together; `MODE_RANKS_LIVE` stays off until 1 and 2 land.

## Order
The #1249 reviewer (xhigh) runs now. Then R1 (Eric, Dec 5: turn on ranked 50 v 50 and Squads; takes items 1 and 2: notes/briefs/mode-ranks-live.md, xhigh alone), then R2 (their screens, hub, mockup first) beside A or B+C, then A, B+C, D, E (E can run beside B or C: high). Should-fix after.

## Items 50-53 (pass 3-6, settings; doc modified Dec 5 22:51; triaged Dec 6 00:20 against main)
- 50 real: nothing checked GLOBAL_CHAT_BOTS / SHOP_FREE at launch. Fixed in #1281 (launch-flags test). BOSS_ADMIN_FIRST and PAYMENTS.live
  stay Eric's launch-day switches. MODE_RANKS_LIVE is already on (Dec 5), so that part of the item is stale.
- 51 real: ALERTS.playRoutes missed /api/tower, /api/events, /api/town/. Fixed in #1281.
- 52.1 (guests in the town: GUEST says locked out, TOWN_AFK.guestTownSec 30 still runs): should. Check the server's /api/town/here gate
  and settle on one rule. Goes with job C.
- 52.2 (solo Boss alone completes the boss / bossWin quests although QUESTS says online only): should, with 3/12/16 (solo results are the
  device's word).
- 52.3 (BOSS_CHECK trusts client nps / tablet for picking boss hosts): should, with 32.1.
- 53 slow week: CROWD_PRE_REWORK and RAID_SETTINGS don't unset crowdMidgame (check whether raids are meant to have midgame votes first),
  dead settings, stale comments.

## Status Dec 6 00:20
Jobs A-E have not started: Dec 5 went to Eric's asks (R1/R2 mode ranks, riders, result row, tower shop). Order from here: tower shop
step 2 (xhigh, running) -> country flags build (xhigh) -> A (xhigh) -> D (xhigh). High slot: seal (running) -> epic landing -> C -> B -> E.
