# Independent review: PR #1318, tower shop v2 phase B (the items' effects; the party floor's marks), head 07e477bd

**Verdict: MERGE AFTER FIXES.** There's no blocker. M1 is a real player-facing bug in two paid items, and its fix is small and
in one place (the runner's quiet turn change). The minors can go in the same PR or in a follow-up.

This was a read-only review, Opus at xhigh, about 50 minutes. The head moved past the brief's 4b4b13dd by one commit (07e477bd: `e2e/areas.json`
places `tower-uses.ts`), so I reviewed 07e477bd. I read the n1/n2 commit (75cfe15e) in full: `carriedItems`' `idle`, `commitPartyFloor`'s
three plans, `startTowerFloor`'s UPDATE, `guestEnd`, `partyFloorWrite`, `writeTowerEnds` and the makeTowerFloor caller in squads-do.ts. I read
the item commits' core, chess and server diffs in full (`tower-uses.ts`, the runner's `prepareItems`, `useTowerItem`, `callStrike`, `sleepyMove`,
`bossMoveKind`, `tower-dice.ts`'s holds, `tower-items.ts`, settings, core `tower-shop.ts`/`tower.ts`, server `tower-shop.ts`'s Extra Life,
lobby.ts's `useItem`). I also read `prepareTurn` and every tower boss's `everyTurn`, the app's menu, chip, hearts, solo and net, the Handbook
change, the tests' bodies (tower-uses, the party item test, the shop v2 e2e) and the two key-size sheets. There are no `node_modules` here,
so I didn't run the suites. CI on 07e477bd: `chess` 1 and 2 are green; `unit` and the 15 e2e shards (full-e2e) were still running when I finished.

**What holds (checked, no finding).**
- **n2 is closed at its cause.** A START's `carriedItems(…, {idle: true})` leaves out the items of any holder with a floor under way
  elsewhere, and the party still starts. All three commit plans re-check every holder inside their first statement: the host's
  UPDATE, the first INSERT's `user_id` subquery (NULL refuses the batch) and the first copy's UPDATE. A refused commit answers "changed"
  and the room reads the START again, so it starts the second time without that member's items. Nobody gets stuck.
  `startTowerFloor`'s `NOT floorUnderWay` is in its own UPDATE now, and a refused write loops back to the read, which answers 409
  "elsewhere".
- **n1 is closed.** A guest's end comes off `with` in one batch guarded by the fight's text. The roll happens only if the leave
  counts (the same rule as core `leaveFloor`), so a retry changes nothing, and the host's end then rolls only those still on `with`. A
  member's end waits while a use of theirs failed earlier in the same pass (`usesOwed`), for up to `strictMinutes`. `viewOf` drops `with`.
- **The party `{t: "item"}` message.** The holder is the seat's own account (`r.accounts`), so nobody can use another member's item.
  `useRefusal` refuses an item that isn't carried or was dropped, one already used, and any use on the bosses' turn or after the end. The
  key, the deadline and the strike and stall windows are checked as for a roll. Extra Strike is refused while a Strike is under way. Each
  use is reported once (`takeItemUses`, by index). A solo use goes through `useFloorItem`, which takes only an item in the fight's own
  list, once by its op key. Fair play: `usedOn` makes a menu item's turn a power turn, the Freeze shield's turns count through
  `diceTurn`, and every new kind reaches `helpedBy` (a solo use's op, or the room's `p.used`).
- **The pieces.** Pawn Pair's second pawn waits for a later turn and needs you short of 8 pawns again. The Rook and Queen go on your
  back rank at 4 and 6 down, so you end at most 1 and 3 up. Queen's Return's `quiet` square is attacked by nothing of theirs and attacks
  nothing of theirs, which covers the king, so the queen never gives check.
- **Extra Life.** The tickets, the counter, a fight that's NULL and `extra < perClimb` are all checked in the buy's own `when`, and
  `met.extra` goes in the same op. It takes no slot. "Start a climb first", "Finish your floor first" and "One a climb" grey the card.
  Old climbs read `extra` as 0 (runOf, `EXTRA_OF`'s COALESCE), so no migration is needed. Erase deletes the row.
- **Screens.** In `items-sheet.png` (every key size) and `items-board-360.png`, the three hearts fit the two's room, the barrier and
  the ice show, the tokens and "On this floor" fit the top line, and the menu opens over the board, which Eric allowed on Nov 4. Nothing
  shifts.
- **The changed checks.** The kit's `never` for `ITEM_STEP` is sound. It now compares snapshots, so a second item due at the same turn's
  start passes, while a step that plays and changes nothing is still caught, and the `KIT_TURN_STEPS` cap still catches a loop. The
  shop's e2e still proves buy, hands full, sell and refresh on the server in the same boxes. "No new items" can't come for anyone now (a
  best floor of 0 gives a pool of 5), so moving it to the unit tests hides nothing. No guard test in `docs/rules/eric.md` changed, and
  the commits carry no Co-Authored-By.

## Blocker

None.

## Major

**M1. Hush and Slow Start quiet a turn change by skipping each boss's `everyTurn`. For most tower bosses, `everyTurn` only shows what
his move already did. The effect still lands, but its moment never plays, and Hush is spent on it without stopping anything.**
`packages/chess/src/boss-powers.ts:157` (`if (item.quiet) return …`, before `rules.everyTurn`); `packages/chess/src/runner.ts:579` (Slow
Start: every turn change before 7 is quiet), `:582` and `:588` (Hush: "a power came" is any event the quiet run lacks).
- *How it fails, Slow Start:* on every turn change from 1 to 6, the `everyTurn` events are dropped while the board changes stand.
  Wrangler's long pull happens on his first move (pig.ts:1211). Its lasso moment is pushed as turn 2 begins (pig.ts `everyTurn`), so
  with Slow Start his pawn jumps three squares with no lasso. The Gardener's opening toss (`plantMany`, turn 1) never shows. Sawyer's
  split pawn appears with no split if it comes in turns 1 to 6. A Dash capture in turns 1 to 6 steals time at his turn's end
  (afterBossMove), but the `slap` moment that shows it never plays. Chandy's upgrade and queen-aim moments are dropped too (his aim's
  victim lock is set in `everyTurn`, so it's skipped as well).
- *How it fails, Hush:* `came` counts every event the loud run has. So Hush is spent at the first turn change that reports anything,
  and that is usually not a passive or an ultimate. With Moo, the Moonbeam's stun is set by his move and binds through his layer:
  Hush is spent and the piece is still stunned, now with no moonbeam shown. With Dash, his cosmetic `clockFit` every 4 or 5 moves, or a
  slap that has already stolen your time, spends it. The same goes for Timber's drops, Tiger's balloons, Zebra's dough and Hopper's
  carrots. The card says "The bosses' next power doesn't come", and here the power came and was hidden. The opposite case: a boss whose
  ultimate stays "running" for the rest of the battle keeps `ultAt`, so Hush never fires at all (`:582`). Stranger after his last storm
  (`ultimateRunning`: `ults >= stormMax`) is one, and his Frostfire strikes keep coming. Hopper after his cast is another. The menu
  shows Hush live, the player uses it, and nothing ever happens.
- *Why the tests miss it:* tower-uses.test.ts checks only that a quiet happened in 3 or more battles (`hush:quiet`), and that Slow Start
  shows no `warnAt` or `ultAt` before turn 7. The kit doesn't check that a board change has its moment.
- *Fix (one place):* a quiet turn change skips only the ultimate's step and the passive, and still runs `rules.everyTurn`, so what
  his move did still shows. The one `everyTurn` that starts something is Dash's Rush warning, which can read a `quiet` flag on
  `TurnContext` (or Slow Start can accept it, since the Rush comes only from `dashScramble.from`). Hush's `came` then compares a run
  with everyTurn but no passive or ultimate against the loud one, so it's spent only on what it stopped. Its wait at `:582` should use
  `ultimateUnderWay` minus "spent for good" (`ultCapped`, or `ults >= max`), or quiet the passive anyway while an ultimate runs. Tests:
  Slow Start against Wrangler shows the `pull` event on turn 2. Hush against Moo or Dash is spent only on a passive or an ultimate, and
  each board change has its event.

## Minor

**m1. Queen's Return's "1 a climb" became "held one at a time" (`holdMax: 1`).** `packages/core/src/settings.ts:1610`; decision note
call 7. The design table's limit is "1 a climb". Eric said "it shouldn't really appear that often". Now a queen that lands can be
bought again and land on the next floor of the same climb. The design expects one in about 10 visits at floor 60, so that's a real
chance deep in a climb. *Fix:* keep `holdMax: 1` and also count landings on the climb, e.g. `met.queens`, set when its use is written
(`useTowerItem` for `queens-return`). A held queen then doesn't go into a floor of a climb that has had one (`carriedItemsOf`/`carriedItems`).
Or the director records the change of rule with Eric.

**m2. A party member's free leave never gives anything back, and phase B makes that common.** `packages/server/src/tower.ts:1464`
(`partyFloorWrite`: a free leave writes the run and the roll only), `guestEnd`; `packages/chess/src/tower-uses.ts:72` (`startItems`:
every carried start item is used as the battle begins, including a member who hasn't connected yet). On main, only a Dice Block rolled in
the first move could be lost this way. Now everyone who carries Slow Start or Sleepy Bosses into a party floor and leaves before
the party's 2nd move loses it (8 or 10 tickets). So does a member who never comes. Solo gives the same item back
(`leaveFreeWithItems`, as the design's "A free leave … gives back everything that floor used" says). The same code has a sibling:
two members carrying Slow Start (or Sleepy Bosses) both have theirs spent for one effect, since `carries` is board-wide. *Fix:* give
back the member's used items of that fight in their free leave's batch (the end already waits for their uses: `usesOwed`). Mark
only the first holder's copy of a board-wide start item as used. Test: a member leaves at move 1 holding their Slow Start; a party of
two Slow Starts spends one.

**m3. Sleepy Bosses' weaker moves make the God King claim a Strike he never made.** `packages/chess/src/runner.ts:1778` and `:1865` (and
`:1845`): `applyBossMove(move, kind === "stagger")` sets `bossLast.staggered`, and `godKing.ts:109` then says "My strike still rings in its
ears!" or "See? It stumbles." on up to 5 of the bosses' first 10 moves. *Fix:* pass `staggered` only when `staggerNext` was set (a real
Strike), or give Sleepy its own cue.

**m4. The re-dealt turn refunds the time already spent on the move (call 1).** `packages/app/src/solo.ts:1090` (`dealAgain`), `lobby.ts`
`useItem` → `nextRound`. Any menu item now gives back the time you've spent on the move, so Extra Time is worth that time plus 30 s,
not "30 more seconds on one move". Hush or Lullaby used at the 9-minute mark of a hard move hands back 9 minutes. That's at most three
menu items and a roll a floor against a 600 s bank, and the Dice Block already did the same, so it's bounded. But it's a new edge for
every item, and it isn't the design's. *Fix:* charge the time spent to the bank before dealing again (solo: `bankMs -= elapsed`; the
room: the same in `useItem` and `rollDice`), or record that a used item gives the move's time back and price Extra Time with that in
mind. Either way, the card's "on one move" should match the bank (see the nits).

**m5. Lullaby doesn't call off Dash's warned Scramble Rush.** `packages/chess/src/runner.ts:735` deletes `warnAt` only. Dash keeps his
warning in his own state (`dash.rushWarn`, dash.ts:219), so after "Next turn: Scramble Rush" the meter empties and the Rush still comes.
The runner's comment and the note say "a warned ultimate called off". *Fix:* clear `dash.rushWarn` too (a `calm` hook on BossRules for
bosses that keep their own warning), or say the Rush is the exception.

**m6. The download leaves out the lives bought.** `packages/server/src/tower.ts:1110` (`towerDownload`'s runs list `floors` and `lost`,
not `extra`). The ledger shows the 45 tickets, but not which climb got the life. *Fix:* `extra: runOf(r).extra ?? 0` and a word in
account-data.ts's comment.

**m7. A host who leaves free still leaves the guests who played on without a counter roll.** `packages/server/src/tower.ts:1464-1466`:
the host's free end rolls no guest and clears the fight, so each guest's later end finds no host (`guestEnd` returns). This is the other
half of the delta review's n1, and the brief's fix didn't cover it. The stakes are low: their counter stays the same. *Fix:* when the
host's end is free, keep the guests' marks by writing the fight back with only `with` on a flag, or roll each guest whose own later end
counts by reading the fight id from the room's queue. Or record that guests roll only with a counted host end.

## Nits

- Freeze and Roadblock can be spent on nothing. `useTowerItem` calls `useRefusal` without `full` (`runner.ts:724`), so "nothing" is
  never checked, and the menu row stays live. That's rare (only his king can move), but an item is lost. Pass `full` there.
- `tower-uses.test.ts:136`: the comment says the layer's lift (Roadblock on his only move leaves him that move) is checked, but the line
  is `void bossAllowed` with no assertion.
- Handbook (`content.ts:374`): "Other items you use from your God King's menu on your turn, like Freeze, Hush or Extra Time, and using
  one doesn't use your move." isn't a whole sentence (writing.md). Suggestion: "You use other items, like Freeze, Hush or Extra Time,
  from your God King's menu on your turn. Using one doesn't use your move."
- Extra Time's card line (`settings.ts:1591`) still says "on one move". The item adds 30 s to the bank, as the menu row says ("Adds 30
  seconds to your clock."). "You get 30 more seconds on your clock." would match what it does.
- Replacing a climb (`newTowerRun` with `confirm`) drops its Extra Life with no word on the confirm.
- `writeTowerEnds` (lobby-do.ts:1087): a guest's end skipped for an owed use can be passed in the same pass by the host's end, which
  then rolls that guest even after a free leave. It needs a D1 failure first.

## The helper's calls (decision note)

1. The re-dealt turn: one path, as the roll's, which is good. Not charging the time spent is m4.
2. Extra Time to the bank: fine, and it's right for the team clock. The card's words are a nit.
3. Hush not stopping a step on his own move, and waiting while an ultimate runs: acceptable as recorded. But its "came" and its wait
   are M1, so as built it's mostly spent on moments, not powers.
4. Slow Start quieting turns 1 to 6: the length is right ("5 turns later"). The way it quiets is M1.
5. Sleepy Bosses as the Strike's weaker move: fine. `kingStrikeLoss` is small (5 to 15 points), so "a little worse" holds. The line is m3.
6. Freeze as the Dice Block's Freeze, picked from his best move: fine. Its shield (you can't take the frozen piece) comes with it, and the
   refusal line explains it.
7. "One a climb" for Queen's Return as one held at a time: m1. It departs from the design table. Extra Life's check on the climb is right.
8. Spyglass, Cleanse and Second Stand wait: right. **Second Stand is Eric's call** (a tower floor never calls the Last Stand, Nov 19), so
   the director should put it to him.
9. The party marks: n1 and n2 closed, as above.

No item breaks one of Eric's standing rules. No tower floor calls the Last Stand. Extra Strike keeps one Strike a move (`staggerNext`)
and shows no engine move. Wrangler's tower floors have no ultimate (`noUlt`), so Lullaby reads calm there. The PR body lists the
checks it changed.
