# Delta review: PR #1318, tower shop v2 phase B, the review's fixes (06ea9965..4b8e41d1)

**Verdict: MERGE AFTER FIXES.** There's no blocker and no major. Every finding is fixed at its cause, and M1 is fixed well. One fix,
m2, is only half done: a guest in a host's climb loses their items when the host's end is written before theirs, and that half has no
test. The fix is a few lines in `guestEnd` and one test, and it belongs in this PR because it costs players tickets. The rest are nits.

This was a read-only review, Opus at xhigh, about 50 minutes. I read the whole diff, every tower boss's `everyTurn` (17 of them), the
`calm` and `warned` hooks against the state each one touches, the room's and solo's clock paths, `guestEnd`, `partyFloorWrite`,
`writeTowerEnds` and `takeTowerEnds`, and the two key-size sheets. I installed the packages and ran `packages/chess/test/tower-uses.test.ts`
at 4b8e41d1: 7 of 7 pass. I then ran the new test file against 06ea9965 (the code before the fixes): 6 of 7 fail. With the Lullaby
check switched off so the run gets further, the Hush battle fails with `moo:5: moonbeam not shown`, which is the review's exact case. So
the new tests do catch the old bugs. I didn't run the server or app suites. CI on 4b8e41d1 when I finished: `plan`, `chess (1)` and
`chess (2)` are green. `unit` and the 15 e2e shards were still running.

## What holds (checked, no finding)

- **M1, the quiet turn change.** `prepareTurn` now skips only the ultimate's step (`!item.quiet` in `ultNow`) and the passive (the
  return moved after `everyTurn`). I read all 17 `everyTurn`s. Dash's is the only one that starts a power, and `t.quiet` holds both his
  Rush's warning and the Rush itself. His pop-off is set before that check, which is right because it's only state for his thinking
  pause. The others only show what his move set (`x.at + 1 === t.turn`). The exceptions are Ginger's blizzard, Grex's candle and the
  Stranger's storm, which advance an ultimate that's already under way and run only while `ultAt` is set, so never in Slow Start's
  turns. Chandy's lock-on now runs on a quiet turn too, which the review asked for.
- **Hush is spent only on what it stopped.** Events from `everyTurn` are now in both runs, so `came` can only come from the passive or
  the ultimate. `own(loud) !== own(still)` reads Dash's Rush correctly: `rushWarned` is false once `rush` is set, so a Rush coming in the
  loud run differs from the still-warned quiet run. Then `calm` clears it, and `rageUsed` empties his meter.
- **Hush never waits forever.** I checked every tower boss's `ultimateRunning`. The ones that can run for the rest of the battle are
  Birdie, Hopper, Chandy, Wrangler, Smudgy, the Stranger, Timber and Zebra, and each is `ultimateOnce` or has an `ultimateMax`, so
  `ultimateSpent` releases the Hush. Tiger's hoops, Grex's fire, Moo's full moon and Ginger's blizzard all end on their own. Recluse
  (`() => true`) isn't a tower boss. One small cost: during the Stranger's last storm, the Hush can now quiet his passive while
  `everyTurn` keeps the storm going. That's the rule as written ("his passive is all that's left"), and it's fine.
- **m3.** `applyBossMove`'s default `staggered = !!this.state.boss?.staggerNext` is read before line 1998 clears it, so a real Strike is
  still claimed. The new Slow Start check (`claimed` is empty) covers Sleepy Bosses.
- **m4.** Solo's charge is the same `thinkMs` that `score()` uses: `now - playStartedAt - frozenMs(now)`, capped at `allowedMs`. The room
  charges `thinkTime` up to the deadline, which already leaves out the Strike and Dash's stall beats. Extra Strike returns before the
  charge on both paths, which is right because its turn isn't dealt again. Extra Time adds its 30 s before the charge, so the order doesn't
  matter. Solo's `dealAgain` has only two callers (the roll and a menu item). The bank is clamped at 0, so an item used as the clock
  runs out leaves 0, and the dealt-again turn flags. That's correct. The Dice Block's server tests now check the team bank.
- **m5.** Chandy's `whole` feeds only `dodgeMeter`. Wrangler's `sdBase` feeds only his meter, `showdownReady` and `showdownScouting`.
  Birdie's `calmLost` is read by both his meter and his fall check, so the bar and the rule agree. Folio's `warned` is cleared. The
  Lullaby menu row reads `warned` too. The other bosses' own warnings (Birdie's train, Hopper's `passWaits`) belong to a passive or to
  the pass guard, not to an ultimate's meter, so leaving them alone is right.
- **m1.** An `off` item is never in `fight.items` (so `useFloorItem` answers `used: false`, which is tested), `dueItem` skips it, and the
  menu and chip grey it with "One a climb.". It's counted at `finishTowerFloor`, at a counted `stopTower` and at a counted
  `partyFloorWrite`, each after that floor's uses are written, and each in a write guarded by the fight, so a retry never counts it
  twice. A free leave neither counts it nor keeps it. Counting at the end, not at the use, is the right call, for the reason the fix
  note gives. Old climbs read `queens` as 0, so no migration is needed.
- **m6, m7, the nits.** The download has `extra` and `queens`. The decision note records m7. Freeze and Roadblock pass `full`, and the
  view's `nothing` greys their rows. The `tower-uses.test.ts` assertion is real. The Handbook line is two whole sentences. Extra Time's
  card line is fixed. The "Start over" confirm names the Extra Life.
- **The test sweep.** `ready` in `tower-shop.test.ts` is `withLife` minus the items used as they're bought. Extra Life's own describe
  (`buyLife` and the counter helper at :823) still deals it through `withLife`, so nothing about Extra Life is hidden. The e2e now picks
  the first counter item that takes a slot and has no limit of its own, and fails with what was dealt if there isn't one. That's sound,
  because it still drives the real counter. The CI red at :337 was the test's own assumption that every dealt item takes a slot, not a
  product bug. No guard test in `docs/rules/eric.md` changed (none of the touched test files is listed there). No commit carries a
  Co-Authored-By.
- **Screens.** `fixes-1318-menu-sheet.png`: Queen's Return's row reads "One a climb." and is greyed at all eight sizes, inside the
  menu's box, and nothing moves. `fixes-1318-over-sheet.png`: the confirm's two sentences fit at every size, with the buttons whole.
  The text follows writing.md.

## Blocker

None.

## Major

None.

## Minor

**m-a. m2 is half fixed: a guest in a host's climb whose end is written after the host's end gets nothing back, and that path has no
test.** `packages/server/src/tower.ts`: `guestEnd` returns (`if (!host) return;`) when the host's fight no longer lists the guest in
`with`. The host's own end always clears the fight (`partyFloorWrite`'s UPDATE sets `fight = NULL`, whether the end is counted or free).
- *How it fails, case 1:* a host's climb where a member was admitted but never came, carrying Slow Start or Sleepy Bosses. The runner's
  constructor (`preparePowers`, then `prepareItems`, then `startItems`) uses their item before the room's `dropGoneItems` runs, and
  `dropItems` keeps a used item, so `takeItemUses` reports it and the use is written. At the end, `takeTowerEnds` queues
  `this.r.humans` first, the host among them, and the admits who never came after them. The host's end clears the fight, so the admit's
  free end reaches `guestEnd`, finds no host and returns. Their 8 or 10 tickets' item is lost, and the host's counted end has also
  rolled their counter.
- *How it fails, case 2:* the host leaves free at the party's first move, and a guest leaves free right after, still before the 2nd move.
  The host's free end clears the fight, so the guest's free end finds no host, and their start item is lost.
- *Why the tests miss it:* the new test ("a party member's free leave gives back…") uses `preparePartyFloor` with no host climb, so both
  members have party copies, and every end goes through `partyFloorWrite`'s own row. `guestEnd`'s `giveBackFree` never runs in any test.
- *Fix:* when `guestEnd` finds no host and the end is free, still give back. Call `giveBackFree(sql, end.uid, fightId, now, when)` with
  `when` meaning "no give-back yet". The op id `tower-back:<fight>:<ledger id>:<item>` already makes it once, and no use can arrive
  after the host's end (`useTowerItem`'s `underWay`). A smaller alternative covers case 1 only: queue the never-came admits' ends before
  `this.r.humans` in `takeTowerEnds`. Add a test with a host's climb (`tower-squad.test.ts` has the setup) and a guest's Slow Start whose
  free end is written after the host's end.

## Nits

- **A guest's late use can miss the host's count.** `writeTowerEnds`' `usesOwed` holds only the owner's own end. If a guest's
  Queen's Return use fails once in a D1 write, the host's counted end in the same pass reads `queenOn` without it, and the climb isn't
  counted. The same goes for another member's copy in a party. It needs a D1 failure first, the same family as the earlier
  `writeTowerEnds` nit that was left.
- **`own(loud) !== own(still)` also fires if a passive clears a boss's own warning.** None does today (Dash's and Folio's are cleared only
  by the Rush, the crease or `calm`). If a later boss's passive clears its own warning, the Hush would treat that as an ultimate and empty
  his meter. A line on `BossRules.warned` saying it must change only through `everyTurn`, the ultimate or `calm` would keep it that way.

## The fixer's calls

1. Counting Queen's Return at the end, not at the use (m1): right, for the reason given (the end rewrites `met` from a read taken before
   the use).
2. Fixing every boss's own warning and meter for Lullaby, not only Dash's (m5): right, and each hook is small and touches one field.
   Birdie's `calmLost` changes his fall rule (it now counts the material lost since the Lullaby), which is what "empties his meter"
   means for him.
3. A Hush that stops Dash's Rush also empties his meter: consistent with an ultimate. Fine.
