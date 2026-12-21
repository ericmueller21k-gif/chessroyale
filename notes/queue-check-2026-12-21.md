# Every ask not marked done, checked against main (Dec 21, main at c9292c56, #1602)

Checked in the code, the merged PRs and the live site. Sizes: small (an hour or two), half a day, big. "Wave" = a helper from the Dec 21 wave has it.

## Done (ASKS.md said open, queued, building or unverified)

| Ask | Proof |
|---|---|
| Dec 11 · 50 v 50 knock-out's look | #1378 (Eric: "The cut is slick yea, good to go"); the Dec 17 play-through's fixes after it |
| Dec 11 · Ranked 1 v 1 test ladder | #1376, #1387: a switch per admin account, Win and Lose, kept out of ranks and fair play |
| Dec 11 · Rank-up moment | #1440 |
| Dec 11 · The Stranger's new moves at floors 10, 20, 30 | #1351 Gravity Well, #1401 Cyclone, #1408 Soul Blade, #1411 floors, #1466 Boss Battle |
| Nov 27 · Big Boy's line after the toss | #1374 |
| Nov 28 · Town shop: board keeper, boards, preview | #1379, #1381, #1386, #1461; boards in the locker #1569. More keepers: later, by Eric |
| Dec 2 · Languages | #1515, #1528 es, #1530 pt-BR, #1531 fr, #1529 de, #1539 ru, #1537 |
| Dec 4 · Our own emoji everywhere | #1364, #1434; a unit test keeps stock emoji out |
| Dec 4 · Phone stays awake in queues and matches | #1363, #1434 |
| Dec 4 · Nothing shifts: the audit | #1366, #1372, #1375; docs/areas/screen-containers.md |
| Dec 6 · Tower sign's text size | fixed by #1333, measured in #1374 |
| Dec 10 · Tower shop "same 3 items" | #1361: Freeze and Roadblock from the start (the pool was too small, not the draw) |
| Dec 10 · "Victory" off-center | fixed by #1349, measured at all 8 sizes in #1374 |
| Dec 13 · Child grows slower | #1398, #1428 |
| Dec 13 · Several lines a moment, no repeats | #1399, #1509 |
| Dec 13 · Hidden Boss hearts drain | #1404 |
| Dec 13 · Hidden Boss measuring stick | #1414 |
| Dec 13 · Last Stand card's width | #1402 |
| Dec 13 · Shop background hid menu and chat | #1403, #1423 |
| Dec 13 · Birdie's Train softer | #1409 |
| Dec 13 · No black shadow under a boss | #1406 |
| Dec 14 · Boingo's stacking tower | #1413, faster #1435 |
| Dec 14 · Item trackers (Scoresheets, the Forge) | #1441 to #1445, built and off (`TRACKERS.enabled` false) |
| Dec 14 · Friend trades | #1438, #1439, admin undo #1448, built and off (`TRADES.enabled` false) |
| Dec 21 · Every helper on 5.6 at high | #1603 |

## In progress (the Dec 21 wave)

- Ten chromas per champion, primary and secondary: PR #1604, open draft. Royal and Stained Glass after it (`chromas-two-more.md`).
- Storm Wizard (#1600) and the Ninja (#1601) are merged, testers only. Baboon, Goose, Bunny, God Queen, Reina: wave.
- Champions tab, the hollow-pawn reveal, the one-button random buy: wave (the buy merges last, full lane).
- Dungeon: second extra life and four presents moved: wave (#1602, which it waited for, is merged).

## Not done, nothing needed from Eric (best first)

| # | What | Size | Collides with |
|---|---|---|---|
| 1 | **"The interaction chat between the bosses" (Nov 28).** The lines are written and never shown: `characters/tower-banter.ts` (`TOWER_BANTER`, plus the clerk's `CLERK_LINES`) is imported only by its test. "Banter wiring" was queued Nov 21 and fell off the list. Show them on shared tower floors | half a day, boss lane | tower floor screens, `tower-clerk-climb.ts`; none of the wave's files expected |
| 2 | **Moving items in town, next batch (Nov 27).** `TOWN_ITEM_FRAMES` has the tube, candy cane, magician staff, rabbit hat and hose. Missing: crown flames, parrot, tommy gun, the tube's confetti. #1022 calls it "a table line each"; frame rate must be measured | small | `settings.ts` (one line each) |
| 3 | Town specs hold idle towns by default (SMALL). `town-ranked.spec.ts` still does it by hand; no default in `e2e/helpers.ts` | small | `e2e/helpers.ts`, which any e2e helper may touch |
| 4 | Alfil's Tusks cap test, and "greyed" in the caps note (SMALL). `alfil.test.ts` never checks `tusksCasts` 1, 2, then null | small | none |

Not asks of Eric's, but queued in STATUS.md, never built, and worth more than 2 to 4:

- **The arrival path's database load.** The top launch blocker: see launch-check, item 1. Half a day to big. Collides with account-smalls and champion-shop (`accounts.ts`).
- **The host's fallback re-check** (STATUS, Dec 18, "step 1b"). When the engine server is out of budget or silent, close calls get no re-check, and top-quarter players are cut
  4.6 times as often (`reports/engine-budget-plan.md`). Half a day, full lane. `lobby.ts`, `lobby-do.ts`, `net.ts`.
- Pipeline audit Dec 21: town-controls 80% slower; skip the PR e2e for docs-only diffs; lazy-load two boards, Santa's match and trades. Small each.

## Needs Eric (one question each)

- **Bots during the beta (Nov 26).** Do you still want beta bots with a "HunBot" tag? Nothing is built. The six old calls only matter after a yes.
- **Payments.** His steps, in launch-check, item 10.
- **Chat reports judged by a model (Dec 3).** Will you make the API key and save it as a Worker secret? The judging itself isn't built (no code reads a key): half a day after.
- **Tower prizes (Dec 3).** What should the five prizes be? You said you'd take another look.
- **Several bosses on one floor (Dec 10).** Should they all react to every move, or stay idle between their own turns? (The "unlock items earlier" half was answered by #1361.)
- **Stranger's lines (Dec 10, 13).** Keep ours for Gravity Well, Soul Blade and the Cyclone, or send your own? All are in the game and marked placeholders in `stranger-lines.ts`.
- **Auto chess against people (Nov 10).** Still wanted? The page calls auto chess shelved (your words, Oct 19).
- **Landing sound toggle (Nov 11).** Still wanted? Every clip there is muted video, so today there is nothing to toggle.
- **Branch `claude/geometry-tolerances`.** Still on GitHub: delete it on the Branches page.

## Overtaken, parked or ideas (no work)

- Boss dungeons (Nov 28): overtaken by the Holiday Dungeon (minions, then Santa), built, admins only.
- Tower and Hidden Boss games recorded on the server: parked by Eric, Dec 10.
- Item market and cash-out: shelved by Eric, Dec 14. A reason to buy items: answered by friend trades and Scoresheets.
- Upright tablet layout: closed. Nameplates in rank colors, God King rank chromas, another tower boss, the penguin as top challenger, Star Rider's weapons, the tube-man rook: ideas.
- SMALL: Ginger's stairs glitch (Eric: "I don't want you to do anything" yet), the tower glitch sweep (offer it when he asks), the known-bugs list (write it at release).
- ASKS.md's older mid-November questions (boss select size, Boingo's room, Settings look, burst cheats): overtaken by #1239, #1118, #1139 and #1190.
  Boingo's room and the lossless music masters have no later record; not worth asking.

## Seen on the way

- Main's run on 910c4be8 (#1601) is red for one flake: `e2e/friends.spec.ts:252`, desktop, "friend bots". 1,572 passed, 0 failed. Main's run on c9292c56 was still going at 23:00Z.
