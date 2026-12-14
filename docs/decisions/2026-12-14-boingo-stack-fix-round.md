# Boingo's Big Top Tower: the review's fix round (PR #1413)

Dec 14, 2026. The independent review of #1413 found one high, one medium and three low findings, and a few nits; the director's calls are in
the brief (`notes/briefs/boingo-stack-fix.md`). What changed, and the calls made here:

## H1: a solo floor's tower tickets only for runs that fit the server's clock

A solo floor's result sends your taps for each tower, and the server worked each height out again, but nothing tied the runs to time: a
floor dealt Boingo, ended 1 ms after its start with four top runs, paid 4,000 tickets. Now (core `stackHeightsOf`, server
`finishTowerFloor`) the runs are walked in order against `now - fight.startedAt`, the server's own clock: each needs a gap before it and its
own time (`introMs`, its rows as `stackRun` times them, `holdMs`, `outroMs`); the first that doesn't fit and every one after it aren't paid.
None are paid sooner than `BATTLE_TOWER.soloWinMinSeconds` either (the win's minimum, now on any floor that pays tower tickets).

**`BOSS_POWERS.boingoStack.minGapMs`, measured from the rules** (a pair: before his first tower, then before each later one; one number
would have had to be the first's, far under the real gap between two towers):
- A crowd turn on a solo floor takes at least his thinking (`bossThinkMs`: 1,200 ms; Dash's 350 on a floor he shares, so 350 is used) and
  his move's show (`BOSS_MOVE_ALONE_MS`, 450): 800 ms. Your own thinking, the battle's intro and the verdict's moment aren't counted.
- **The first tower** comes at crowd turn 3 at the earliest: nothing fills his meter before your first move (and the test switch warns on
  turn 2 too), then the warning's turn. Turns 1 and 2 and the warning's moment (`POWER_FX.warn`, 1,700): 2 x 800 + 1,700 = **3,300 ms**.
- **The next tower** comes 17 crowd turns after the last at the earliest: his ultimates take turns, so the funhouse comes between. The
  meter is spent through the tower's turn (T); it can fill in one move (his queen taken with the move's own 8 points: (50 + 8) x his rageSpeed 1.8, over 100), so its warning
  comes at T+2 and the funhouse at T+3; it runs 12 turns (`funhouseStepTurns` 4, three steps) with the meter spent, so the meter fills again
  at T+15 at the earliest, its warning at T+16 and the tower at T+17. A floor of several only holds his step (it waits for his own turn
  change) and slows the meter (`rageScale`), never sooner. 17 x 800 + 2 warnings (3,400) + the funhouse's screen (`BOINGO_FX.funhouse`,
  5,200) + its 3 spins (2,600 each) = **30,000 ms**.
- Where test switches are on (local, e2e, staging) and for an admin, the gaps are lifted (`?power=stack` brings one tower after another,
  the test trigger brings one without a warning), as the win's minimum is; each run's own time still counts.

What it doesn't stop: a device that waits long enough before sending made-up taps (a solo result is the device's word, as a solo win is).

## L3: never on a leave

The director's call: keep the behavior. A tower pays on a floor won, lost or drawn, never on a leave, free or counted. The first note and
`docs/areas/battle-tower.md` now say so.

## M1: online, nobody holds the verdict who isn't playing

One silent player held the tower's verdict for its longest (about 68 s, the clocks stopped):
- A device that hears of the tower after its intro watches; it now says so at once, sending a run with no taps. The lobby keeps a run with
  no taps as none whenever it comes (before, an early one failed the clock check and counted as a miss on row 1, a 0 dragging the median
  down); the verdict leaves it out as it always left out a run with no taps.
- Someone's connection closing now asks for the verdict as the last run in does: once everyone still here has sent theirs, it comes after
  the usual hold (`lobby.ts` disconnect).
- A device marked its run sent before the send, and a send while the socket was closed is dropped: the run was lost. Now a run sent and
  heard of again before its verdict (a reconnect gets the last message again) is sent again; the server keeps the first run a person.

## L1: never a second check, nor a new checker

`stackTake` refused a removal that gave a check only when the side to move wasn't in check already, so taking a pawn could add a second
check (`4r2k/8/8/8/1b6/8/4PP2/4K3 w`, taking e2: b4 and e8 both check). Now a removal is refused when any piece checks the side to move's
king afterward that didn't before. That is the reviewer's rule (more checkers than before) and one step more, my call: a checker of his
taken off (the top takes one of his pawns) can reveal another behind it, the same count but a check the crowd didn't have; that's refused
too, as "never a check-giving removal" reads.

## L2: his line agrees with the banner

His verdict's line was picked by the height alone, so a low tower with nothing he could take said "I'll take a big one!" under "Nothing he
can take", and one where he could only take a pawn spoke of a juicy piece. Now the top and safe go by the height, and below that by the
piece he took: his pawn lines, his piece lines, or a new group for nothing taken. The top with no pawn of his to take reads "He keeps his
pawns".

## Nits

- The tower's dock, watching (a device that heard of it late, or you're out): "You sit this one out." It said "The others are stacking.",
  which isn't true in a solo raid, where bots never stack.
- DashRush's doc comment is back above its interface.
- The quiet's look ahead (`quietAhead`) now foresees `?power=stack`'s warning, as it does the template's ultimate's: a small optional hook,
  `BossRules.testUltimate`, that Boingo fills. The Stranger's own test switches (`?power=gravity`, `soulblade`) have the same gap; out of
  this round's scope.
