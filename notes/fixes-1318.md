## Fix round: the review of #1318 (addendum to the PR body)

Brief: `notes/briefs/tower-shop-v2-b-fixes.md`. Each fix has a test that fails without it (checked by running the new tests on the old code).

**Findings and fixes**
- **M1.** A quiet turn change (Hush, Slow Start) skips only the ultimate's step and the passive. `everyTurn` still runs, so what his move did still shows (Wrangler's pull, Moo's moonbeam, Dash's slap). `TurnContext.quiet` holds Dash's Rush, both its warning and the Rush itself. Hush is spent only when the loud run has a passive's or an ultimate's event, an ultimate, a warning, or a warning of his own (`BossRules.warned`). It stops waiting once an ultimate is his last for good (`ultimateSpent`, `ultCapped`: the Stranger after his last storm, Chub & Chirp after the cast).
- **m1.** Queen's Return is once a climb. When a floor where one landed ends with a counted end, that end's own write adds it to `met.queens` (`queenOn` reads anyone's use op on the floor). I count it at the end instead of at the use (my call): the end rewrites `met` from a read taken before the use, and a free leave gives the queen back, so a count written with the use would be overwritten or wrong. Once the climb has had one, a held queen goes into its floors marked `off`: it never lands, and the God King's menu and the chip show "One a climb.". In a solo floor it sits in the fight's `off`, never its `items`, so a device can't claim a use.
- **m2.** When a party member leaves free (`partyFloorWrite`, `guestEnd`), the items of theirs the floor used go back to them, first in the leave's own batch (`giveBackFree`). A rolled Dice Block is never given back. A start item carried by two members uses only the first holder's copy (`startItems`).
- **m3.** `bossLast.staggered` is set only for a real Strike (`staggerNext`), the same as online, so the God King never claims a move that Sleepy Bosses made.
- **m4.** The runner's `chargeTurn` takes the time already spent on the move off the bank before the turn is dealt again. It runs in solo's `dealAgain` and in the room's `useItem` and `rollDice` (`thinkTime`). Extra Time's card now says "You get 30 more seconds on your clock."
- **m5.** I added `BossRules.calm` for Lullaby and for a Hush that stops an ultimate. Checking every boss turned up more than Dash's `rushWarn` (my call to fix them all): Folio's warned crease line stayed on screen after Lullaby, and Lullaby emptied no meter that a boss keeps himself (Chandy's Dodge meter, a lone Wrangler's showdown, Birdie's fall). Birdie's fall now counts from `calmLost`. The menu's calm check also reads `warned`. A Hush that stops Dash's Rush also empties his meter, as it does for an ultimate.
- **m6.** The download lists each climb's `extra` and `queens`.
- **m7.** No code. The decision note records that a guest's counter moves only with a counted end, their own or the host's.
- **Nits.** Freeze and Roadblock use `useRefusal`'s `full` check, and the view's `nothing` greys their rows: "No piece of theirs to freeze now." and "No square to block now.". `tower-uses.test.ts` now has a real assertion that Roadblock leaves him his only move. The Handbook line is two whole sentences. Extra Time's card line is fixed (see m4). The "Start over" confirm says "The Extra Life you bought for it ends with it." (`extra` is now in the run's view). The `writeTowerEnds` nit is left, as the brief says.

**New tests**
- chess `tower-uses.test.ts`:
  - a watcher on every tower boss's `everyTurn`, passive and ultimate: every turn change runs `everyTurn` and shows its events, and the Hush is spent only on a turn where a power came;
  - Dash's warned Rush called off by Lullaby and by Hush;
  - Folio's crease line called off by Lullaby;
  - Freeze refused when there's nothing of theirs to hold;
  - one copy of a start item;
  - an `off` item never lands.
- server `tower-items.test.ts`: Queen's Return once a climb, solo and party; a party member's free leave gives back their items.
- app: `boss-clock.test.ts` (solo charges the bank on a used item), `tower-item.test.ts` (the menu's greyed rows).

**Changed checks (old → new)**
- `tower-uses.test.ts`, "each is used":
  - Lullaby: it exempted every boss with a meter of his own → every meter must be empty, and no warning of his own may be left.
  - added the watcher's checks: everyTurn shown at every turn change, and the Hush spent only on a power.
- `tower-uses.test.ts`, "Slow Start": added the watcher's checks, plus no Strike claimed, Wrangler's `pull` on turn 2 and the Gardener's `plantMany`.
- `tower-uses.test.ts`, the pure test: `void bossAllowed` (no assertion) → two `layerMoves` assertions.
- server `tower.test.ts`, the download: each climb now has `extra: 0, queens: 0`.
- server `tower-dice.test.ts`: a roll and a Hush now also check that the team bank is charged (4 s, 5 s).
- server `tower-shop.test.ts`, Extra Life: now also checks the download's `extra` and the run view's `extra`.
- No guard test of Eric's rules changed.

**The director's addition: tests that took items from a random counter.** The cause was the shared helper. The server shop tests' `ready` dealt every built item, Extra Life included, and the tests then assumed every item dealt takes a slot.
- server `tower-shop.test.ts`:
  - `ready` deals a counter of slot items only (items used as they're bought are left off). Extra Life's describe uses `withLife`, every item ready, as before.
  - The tests that were exposed: "a buy" (`s.items[0]` assumed a slot item), "refused…" (`s.items[2]` "Your hands are full", the CI red at :337), the race test ("Your hands are full") and the `buyOne` helpers.
  - "refused…" also bought `i0` twice from 70 tickets: the first item is now one without a limit of its own (`holdMax`), and the holder gets 140 tickets.
- server `tower-items.test.ts`, the mid-floor buy test: its local `ready` → slot items only. The check `items.every(i => use === "bought" || state === "carrying")` (06ea9965) → `items.every(i => state === "carrying")`.
- `e2e/battle-tower.spec.ts`, "the seal's shop v2": the first slot → the first slot item without a limit of its own on the counter.
- Core tests deal fixed pools, and the other e2e fakes the card's states, so neither needed a change. Both server files passed 12 runs of 12.

**Screens**: key-size sheets are on director-notes in `notes/assets/tower-shop-v2/`: `fixes-1318-menu-sheet.png` (the queen greyed "One a climb.") and `fixes-1318-over-sheet.png` (the confirm). Every row is whole at every size. The stills spec is `notes/tools/tower-items-fixes.spec.ts`.

**Run locally**: the full typecheck passed, and so did the tower and boss-kit unit tests (chess, server, app, core: 22 files, 368 tests) and the boss tests of Dash, Folio, Chandy, Birdie and Wrangler (534 tests). e2e was not run locally: `solo.ts` traces to every spec, so CI runs the whole suite.
