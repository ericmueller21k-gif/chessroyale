# Review: PR #1301, audit B (Battle Tower floors with 2-3 bosses)

Branch `claude/audit-b-tower-bosses` at `9f1184d8`, against main `653857b9`. Boss lane, one read-only pass. A fresh reviewer, Dec 6.

## Verdict: MERGE AFTER FIXES

There's one Major, and its fix is small. It isn't a regression against main, because on main the Rush at another boss's turn change
never came at all. If the director would rather merge now, the Major can go in a follow-up. The rest of the PR does what it says.

## Blocker

None.

## Major

**1. A Rush that the crowd holds at another boss's turn change shows a blank verdict, and when it fails, his extra move's moment
doesn't play.** See `packages/chess/src/runner.ts:2024` (`else if (due.step.holdsFocus) this.refocus()`) and `runner.ts:2037-2047`
(`extraMoveOver`), with the screens at `packages/app/src/components/DashRush.tsx:55,63,164` and `Dash.tsx:357`.
- The screens read the Rush from the boss in focus (`boss.powers?.dash?.rush`, the view's top level). Once the verdict lands, `stepDone`
  refocuses. When the Rush came at Dash's own turn change, the focus stays on Dash (`next` is Dash), so the screen still finds it. At
  another boss's turn change, which is the case this PR adds, the focus moves to that boss as the verdict lands.
- Failing case (I confirmed it with a scratch test that wasn't committed): use `runner(["gingerbread", "dash"], "rush")` and the steps of
  the new test in `several-bosses.test.ts`, up to `dueKind(r) === "rush"`. Land the Rush with every swept piece put back
  (`places = {m.from: m.from}`). It comes back `held: true`, then `r.boss.id` is `"gingerbread"` and `r.bossView().powers.dash.rush` is
  `null`. Solo then runs `showRush()` with `bossSnapshot()`, and the server runs `broadcastBoss` after `applyStep`
  (`packages/server/src/bosses/dash.ts`: `rushStep`). Both send Ginger's view. For the 2.4 s verdict (`resultMs`), `rushDock` returns
  `{line: "", sub: ""}`, so the dock reads "Ginger:" followed by nothing. "Well done!" never shows, the God King's `rushWell` line never
  plays, and the figure in focus switches to Ginger during Dash's verdict. The `"skipped"` verdict ("too few: No quiet move for him")
  goes blank the same way.
- Failing case, a failed Rush: after `playDue(r, "extra")`, the focus is Ginger. The view's top-level events hold
  `["rushExtra", boss "dash"]`, but `powers.dash` is null. That means `Dash.tsx:357`'s `own` test is false, so `momentsOf` drops the
  moment (`BossPowers.tsx:191-193`). The board shows his second move with no "he moves again" screen.
- Fix, either way is small: (a) have the Rush screens and the `rushExtra` moment read Dash's own part from `boss.side?.bosses` when the
  top level isn't Dash. The view already carries each boss's own part (`runner.ts:2407-2414`). Or (b) keep the focus on Dash until
  the Rush's screen is over, meaning don't refocus in `stepDone` for a timed step and let the round's next `nextStep` or deal do it.
  Option (a) touches less and matches "the screens draw each boss from his own" (audit 2, finding 1). Add one focused assertion to the
  new several-bosses test for a held Rush (the focus and what the view shows).
- Pre-existing, same cause, not this PR's: Hollow's `extra` moment (`Hollow.tsx:275`, `own` reads `boss.powers?.lightsExtra` at the
  top level) has the same problem on every floor of several. After his extra move, `extraMoveOver` refocuses to the boss after him,
  which is never Hollow when n >= 2. I haven't checked this on a screen. It's worth fixing the same way as (a) while the code is open.

## Minor

**2. Hollow's extra move is now stronger everywhere, with no sim.** See `packages/chess/src/bosses/hollow.ts:610-625` and `:809`. Before,
when no quiet move was within `lightsOutExtraGain`, the host answered "" and he skipped. Now `sureExtraMoveFrom` falls back to the quiet
move closest to no gain, and that move can gain him more than the cap. The PR body says this under "What players see", so it's an
informed call (it matches Dash, Eric Nov 8). Still, it changes Boss alone, raids and the Crowd for every Hollow battle. One sim run at
one setting, or a sentence in the decision note saying the cap now binds only when a move fits, would close it. `e2e/hollow.spec.ts`'s
comment ("with no quiet move within the cap he skips it") is now out of date. It's a guard file, so it needs Eric's OK, as the PR says.

**3. An extra move during the crowd's turn counts as one of Chub & Chirp's race moves.** See `hopper.ts:483` (`followMove`) and
`runner.ts:2041-2046` (`extraMoveOver` → `followOthers`). Hollow's or Dash's extra move on the same floor is followed, so
`carrotBattle.afterHisMove` runs. That adds one to `bossMoves`, and if it ends the race, the spin and its prize base land during the
crowd's turn, after its powers were set up. Concrete case: Chub & Chirp + Dash, a failed Rush while the race is on. The side gets 2 race
moves on that crowd turn. That's arguably right, since it's a move, but the decision note's "move for move" doesn't cover it. Either
say so in the note, or skip `followMove`'s race count for a step's move (`hopper.ts:851`'s Double hop already avoids extra moves in the
race, review of #1024).

**4. Hollow and Dash on one floor (the PR's own "Not done").** Confirmed it's reachable: `BATTLE_TOWER.apart`
(`packages/core/src/settings.ts:1556`) doesn't keep them apart. The Rush's sweep (`rush.moves`, set in `prepareTurn` before Hollow's
extra move) is then drawn and judged on the board after his quiet move. If that move lands on a sweep's `to` square, the sweep's copy
draws over his piece (`rushShownFen`). This is rare and cosmetic as far as I can see. Fine to leave noted.

## Checked and fine

- **The focus with one boss and in God King fights:** `refocus` and the new `stepDone` branch are no-ops unless `several()`. Single-boss
  Hollow and Dash only change through the picker (Minor 2).
- **Stuck or ping-pong:** every `holdsFocus` step's `due` clears once it lands (`rush.correct` set; `extra` → `"played"`/`"skipped"`), and
  all of them need `!bossToMove()` and `crowdMoves === at`. The scan in `focusNow` (`runner.ts:2719-2723`) is only in the crowd-to-move
  branch, so the reply order (`next` or `outOfTurn`) isn't touched. Hollow's extra and Dash's Rush on one turn go Hollow (moved) →
  Dash → `next`, with no cycle. A Rush a driver lets lapse stops being due once the crowd moves, so the focus can't stick.
- **Skipping a boss's turn:** while Dash holds the focus, the next boss's own crowd-turn steps are deferred, not lost. `dueStep` checks
  only the focus, but `stepDone`/`extraMoveOver` refocus, and both drivers call `nextStep` again (solo `rushStep` → `nextRound`, the
  lobby `rushStep` → `nextRound` → `nextStep` at `lobby.ts:3270`). `prepareSide`'s new trailing `refocus()` (`runner.ts:2790`) matches
  `bossTurnOver`'s result when nothing holds.
- **Solo, net and server alike:** all three go through the runner's `nextStep`/`applyStep`/`playStep`. The server's view is the focus
  boss's (`bossViewSent`), as solo's `bossSnapshot()` is, so they agree, including on Major 1.
- **Carrots:** `standingOn` with a side is right (`gridOf` letters, upper = White). The crowd's pull takes crowd pieces only, and a boss's
  pull takes side pieces only. There's no double count when Chub & Chirp move themselves (`followOthers` skips the focus).
- **Big Boy `<=`:** it's safe from re-firing. `warnAt` and `ultAt` are deleted together once the ultimate is over
  (`boss-powers.ts:130-134`), and `ultAt === undefined` gates it while it runs. One boss alone behaves the same as before.
- **Hollow's stand-in:** it's deterministic. It uses sorted candidates and `powerRoll(seed, "lights-extra", at)`. The server applies it
  on its own when the host sends "" or a non-candidate, and solo uses it when the engine throws (`.catch(() => null)`). Dash's alias
  `dashExtraMoveFrom = sureExtraMoveFrom` is the same code moved, so nothing changes for Dash.
- **Tests:** the five named files ran once in a worktree of the branch: 5 files, 233 passed. The changed checks match the PR body, and
  no guard test was touched (the `e2e/hollow.spec.ts` edit was reverted).
