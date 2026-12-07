# Delta review: PR #1319, tower shop v2 phase C, the review's fixes (494bd180..788d8db2)

**Verdict: MERGE** (on its own green CI). There's no blocker, no major and no minor. m1 and m2 are fixed at their cause in the runner's
count, and each new test fails without its fix (I reverted each one and ran it). m3, m4 and the solo "no" line do what the brief asked.
The result line fits every key size, including the longest two-digit case. No guard test of Eric's rules changed. One nit is left: a party
reconnect can still leave the Crystal Ball row live when the room will refuse it. It's rare and doesn't need to hold the merge.

This was a read-only review, Opus at xhigh, about 55 minutes. I read the whole delta (16 files) and the code around it: `finishRound`
from the outcomes to the report, `bestMovesNow`, `countBestMoves`, Folio's `crossedOut` and `afterCrowdMove` (single and several bosses),
`helpedOn` and `helpedTurn` and every caller, the room's `useItem` and `doneThisRound`, net.ts `submit`, `useItem` and the round and
`darkTry` messages, `BossDock`'s `canCall` and `itemsOn`, solo's `useItem`, `itemNow` and `useCrystalBall`, the app's `ask` and `askBall`,
`kingSay` and its kinds, `TicketStack` and `tickets.css`, the end-screen column, the three new stills and the earlier result sheet. I
installed the packages and ran at 788d8db2: chess `tower-best` (6 of 6) and `tower-uses` (7 of 7), app `tower-item` (4 of 4). Then I
reverted each fix on its own and ran `tower-best` again. Without m2's `helpedTurn` (per-player `helpedOn` put back) the m2 test fails
with `expected { h1: 1 } to be undefined`. Without m1's `!crossed.has(...)` the m1 test fails with `expected { h0: 1 } to be undefined`.
The other tests pass both times. CI on 788d8db2 when I finished: `plan`, `chess (1)` and `chess (2)` are green, and `unit` and the 15
e2e shards (full-e2e) were still running.

## What holds (checked, no finding)

- **m1, a move Revision crosses out.** `bestMovesNow` runs where the old count ran, before `applyRound`, so `lastCapture` still reads
  the board before the move and `crowdMoves` is still this turn's. It only finds the movers, and nothing is counted there. The count
  now happens inside the board loop after `playOnBoard` and `afterCrowdMove`, and only when the board isn't in `crossed`. Folio's
  `crossedOut` is `revision.at === crowdMoves && !revision.move`. After `applyRound` that's true only on the turn Revision follows, so it
  can't carry over and swallow a later turn's best move. With several bosses, `sideBosses().some(...)` sees Folio's Revision whichever
  boss he is.
- **Nothing counted twice or lost on an ordinary turn.** Each board in `results` passes through the loop once, and `best.get(boardId)`
  is counted once. On an ordinary turn the loop's only skips are `r.lastStand` (already left out by `bestMovesNow`) and `outOfTime`. A
  turn that ran out of time used to count its best moves before the move was dropped. Now it doesn't, which is right, and it changes no
  pay because that floor is lost. The cap is checked per id in `countBestMoves` (`< perFloor`), and the first runner test still reaches
  3 and stops there. The count still lands within `finishRound`, so the snapshot and the party's `PartyFloorEnd.best` read it as before.
  A turn the Last Stand took back is skipped twice over, and no tower floor calls the Last Stand anyway.
- **m2, the helped turn.** `helpedTurn` matches any Crystal Ball whose `used.at` is this turn and returns before any board is read, so
  no member earns a best move on that turn. `helpedOn` stays per player where it should: the drivers' lines (net.ts on a reconnect,
  solo's restore) and `useRefusal`'s "used". In solo, a yes that comes after your move went in but before the judge finishes marks
  `used.at` as this turn, so that turn earns nothing even though no lines were shown. That costs at most one ticket after the ball was
  spent, and it's the same as before the fix.
- **m3, the row after your pick.** The room's ball refusal is `doneThisRound` (a pick, a King call or Hollow's dark run out). A King call
  hides the items (`itemsOn`), and a dark run-out or a `darkTry` that lands moves the phase to "scoring", which already greys every row
  "Wait for your turn.". So `picked` (net's `myPick`) covers the one case left on a live turn. The other items still work after a pick
  in a party, because they deal the turn again, so greying only the ball is correct. Solo has no `myPick`, so `picked` is always false
  there. The note order (used, not your turn, struck, picked) is right. The stills at 360 x 640 and 1366 x 768 show the row greyed
  "Your move is in." with the rest of the menu unchanged.
- **m4, the result line.** `bestMovesLine(n, earned)` names the floor's tickets, and the "+7" just above it makes "the 7 you won"
  clear. It can't read "1 of the 1": a won floor pays at least 5 before best moves. **It fits every key size.** In the container's
  font (Inter, the `sans-serif` fallback the stills were taken with, at least as wide as Roboto or Segoe UI), the 7-ticket line is 262
  px and the longest possible one, "1 of the 10 you won came from a best move." (floor 81 and up, or 41 and up with three), is 270 px.
  At 360 x 640 the new stack is 302 px in a 332 px column. Measured against the earlier result sheet, the 900 x 700 window draws the
  stack at about 0.8 of the phone's size in a 276 px column, which leaves about 30 px. The laptop draws it at about 0.9 in a 304 px
  column, which leaves about 28 px. The other sizes have wider columns. So the line stays on one line, and the stack keeps its height
  when the count lands.
- **The solo "no" line.** `ballNo` fires only on a refusal before the ask (no tower, or `useRefusal`) or on a `false` from `askBall`.
  `ask` already turns a network error or an error status into `ok: false` (after one retry for a network error or a 5xx), and the new
  `.catch(() => false)` covers a thrown `accountReady`. A yes never reaches `no()`. The silent returns that are left (`itemNow` false in the King's strike or a Dash hold)
  can't be reached from the menu, because `canCall` is false then and the menu has no rows. The cue is `critical` and goes through a
  tip's hold, and its key carries `Date.now()`, so each refused tap is answered. A server spend whose answer is lost is still safe:
  a retry on the same ply gets yes (`replay`), as the first review found.
- **The words.** "Your move is in.", "The Crystal Ball can't be used now." and the result line are whole, plain sentences (writing.md).
  The Handbook's best-move sentence no longer ends on a tag-on, and "no move made on that turn earns a best-move ticket" says m2's rule
  once. The decision note is 246 words and records both calls the brief asked for. The area pages match the code (`bestMovesNow`,
  `countBestMoves`, `helpedTurn`, `UseNow.picked`, `ballNo`). The doubled Dice Block heading and the lost indent are fixed.
- **The checks.** The only test files changed are `packages/chess/test/tower-best.test.ts` (two new tests; the `runner` and `bestTurn`
  helpers gain optional arguments, so the existing calls behave as before) and `packages/app/test/tower-item.test.ts` (`picked: false`
  added to the existing `now`s as a type change, one new `picked: true` case, and the line's words). Neither file is named in
  `docs/rules/eric.md`. The m1 test changes `BOSS_POWERS.revisionFrom` and restores it in `finally`, and the file's tests run in order,
  so nothing leaks. No commit in the range has a Co-Authored-By line.

## Blocker

None.

## Major

None.

## Minor

None.

## Nits

- **A party reconnect after your pick leaves the Crystal Ball row live, and a tap does nothing.** *Where:* net.ts's `round` message
  resets `myPick` to null (`packages/app/src/net.ts:789`), and the round message doesn't carry your pick back. The room still has it
  (`round.picks`), so `useItem` refuses it at `packages/server/src/lobby.ts:3564` (`doneThisRound`) with no reply. *Failing case:* in a
  party floor, Ann picks, her phone drops and reconnects in the same turn, and she taps the Crystal Ball. The row reads "Shows the 3
  best moves." and the tap does nothing. If she picks again first, the row greys as it should. It takes a reconnect at that moment, so
  it's rare. *Fix, least code:* have the room answer a refused party ball, for example `{ t: "crystal", key, used: false }` to that
  player alone, and have net.ts say `ballNo` on it as solo does. That covers this case and any other party refusal with the same line,
  and it adds no state. Bringing the pick back on reconnect would also work, but it touches the round message for every mode. This
  can go in a follow-up.

## The fix round's calls

1. m1, finding before the move lands and counting after: right. It's the review's suggested fix, and it reuses the `crossed` set that
   fair play already used, with no new state.
2. m2, no best move for anyone on a helped turn: right, and it's the director's call. The cost is the other members' tickets on one turn
   a floor at most.
3. m3, `UseNow.picked`: right for the live path. The reconnect case is the first nit.
4. m4, the wording: right, and measured to fit (above).
5. The solo "no" line through the God King: right. His bubble adds no box, so nothing on the screen moves, and it never fires on a yes.
6. The `tower.ts:834` retry nit left alone, as the brief said: fine.
