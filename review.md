# Review: #1183, one rule for the timed-out move (branch `claude/timeout-move` @ 2e60791d)

**Verdict: changes requested.** Two Musts. A miss in a Chess960 game now crashes the round, and by the PR's own numbers
letting your time run out still beats playing for most players, which is the problem Eric reported. The rest holds up. The
seeding is right in every site: 50 v 50's team turn makes the same `opts.rng()` draw under the same conditions, just later in
`resolveBoard`, with no draw in between; Dash uses `powerRoll`; Squads uses `rngFor`; every other turn uses `hashPick` and draws
nothing. Solo and online run the same `resolveBoard`, so they agree. The miss score and the AFK count are untouched
(`scoring.ts:376`). Recaptures are made whenever the judge's numbers are there. A top move is played only when it's forced.
No other site still plays the best move or a top-N move. The touched unit tests pass (105/105). The changed tests fail with the
change reverted.

The probes are in `probe.test.ts` on this branch (copy it to `packages/chess/test/` and run `npx vitest run` from the root).

## Must

1. **Chess960: every timed-out turn and every 50 v 50 miss throws** (`packages/chess/src/timeout-move.ts:26` →
   `allowsMateInOne`, `packages/chess/src/squads/board.ts:180` `new Chess(fen)`). chess.js can't read a Shredder-FEN castling
   field (`HEhe`). The runner reaches it from `missesOn` (`runner.ts:1038`, any player who misses) and from the timed-out branch
   (`runner.ts:1055`). Dash's `flagMove` reaches it too.
   - Failing case: 50 v 50 with `crowdStart: "freestyle"` (the pre-game start vote), 6 humans, nobody picks. `runner.score()`
     throws `Invalid FEN: castling availability is invalid`. On main the same match plays `a2a3`.
     `timeoutChoices(chess960Fen(100), null, [])` throws as well.
   - Online, that exception lands in the lobby's round resolution, so one idle player stalls a freestyle 50 v 50.
   - Fix: for the mate check, apply the move with `rules.ts`'s `applyMove` (it handles 960), then ask chess.js about
     `plainFen(after)`, or use the mates helper at `rules.ts:600`, which already returns [] for 960.
   - Add a unit check for a 960 position, plus the runner case above.

2. **Doing nothing still pays, the thing Eric reported.** The brief: "a timed-out move should be clearly worse than a typical
   player's move". The report's table (`reports/timeout-move.md`) gives the timeout move a **mean loss of 3.5 points**. A 1150
   player loses 4.8 and a 900 player 6.1; only a 1500 player does better, at 3.3. So for most players a timed-out move is
   *better* than their own.
   - It's worst in Eric's own case. Under Dash's Time Scramble (3 to 5 s a move), a person plays far below their normal level,
     while the timeout move never blunders.
   - The Dash battle sim doesn't show otherwise. Both arms lose almost every battle (0/1/8 against 0/0/10), so the result is
     stuck at the floor, and the crowd is 50 bots rather than one player.
   - The report says the only remedy is "a bigger loss each time". That remedy fits Eric's words: he wants a move that doesn't
     *lose the game*, which is a per-move collapse, while a modest, steady cost is the point.
   - Suggested fix: a loss floor (`minLoss`, e.g. 6). Step 1 draws from the safe moves below the top whose loss falls in
     [minLoss, lossCap], with lossCap at about 15. Apply the `keeps` check to step 1 as well, so a wider cap can't spoil a game
     (cap 20 spoiled 0.7% only because step 1 skips `keeps`). With nothing in the band, fall back as today.
   - Re-run the move-by-move sim at one setting. The target: a mean loss above the 900 player's (6.1) with "spoils" still at 0%.
   - Replace the Dash battle evidence with one player against Dash (Boss alone at about 1150, scrambled moves timed out against
     played), or drop the claim from the PR body.
   - If the director would rather keep 3.5, that's Eric's call. He said "it's better to just do nothing" is the bug.

## Should

3. **Squads skips a needed recapture, so the Handbook line is wrong.** Without numbers, "safe" only means nothing is left to be
   taken. Passing up a recapture counts as safe (`timeout-move.ts:22-27`, the no-numbers branch at :60).
   - Failing case: the Ruy Lopez exchange, `r1bqkbnr/1ppp1ppp/p1B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4`. The pool is
     `[b7c6, d7c6, d8e7, d8f6, f7f6, f8d6]`, so 4 of the 6 moves leave Black a piece down. The report agrees: Squads gives away
     15+ points 21.3% of the time and spoils the game 9.6%.
   - The Handbook line (`handbook/content.ts`, Squads: "It won't give a piece away") and the reveal's "a safe move" overstate it.
   - Fix one of two ways. Without numbers, when a capture nets ≥ `materialPawns` on the square the opponent's last move captured
     on, keep only those captures; the Squads board has the last move. Or soften the line to "It's usually a weak move, so it
     always pays to play your own."

4. **A won game can drop to level in one timed-out move** (`timeout-move.ts:51`, `level`). The `keeps` threshold is
   `min(best, 0.5) − 0.10`, so from a best of 0.95 a safe move at 0.45 qualifies.
   - Probe: best 0.95, moves below the top at 0.45. It plays `c2c4` (0.45).
   - The report's "spoils" metric (best ≥ 0.3 → under 0.2) can't see this.
   - It's by design for passing up a hung piece. For any other move it throws away a win, which arguably "loses you the game".
   - Suggest: allow the drop to `level` only for a move that passes up a capture the best move makes (a positive `exchangeNet`
     on the best). Otherwise cap the drop at about 2×`lossCap`. At minimum, add "a won game made level" to the sim's columns.

## Nits

5. Stale words, all still saying "a random move" for Dash's flag: `packages/app/src/components/Dash.tsx:34`,
   `packages/app/src/characters/boss-beats.ts:104`, `packages/app/src/characters/dash-lines.ts:10` and
   `packages/chess/src/bosses/dash.ts:223` ("its random move, unscored").
6. **The lobby's no-judge fallback** (`packages/server/src/lobby.ts:3983` `equalBoard`) scores every move 0.5 and passes in only
   the picks and `legal[0]`. When nobody picked, `timeoutChoices` sees one "ranked" move and plays `legal[0]` with no safety
   check. Treating all-equal numbers as no numbers would make it the exchange-check pick.
7. **King callers count as timed out** (`runner.ts:1049`). In a raid where every human called the God King but short of the
   majority, the turn counts as timed out. It gets the timeout move, and against Dash his "Out of time" jab, though everyone
   acted. Before this PR it got the engine's best. That's an edge case, but the jab is wrong there.
8. `dash-lobby.test.ts` checks `timeoutChoices(fen, null, …)` while the runner passes `allowed`. They're equal in that test,
   but `allowed` would be the exact check.

## Tests

- None of the changed or new checks would pass with the change reverted. For example, the raid's played move is no longer the
  best, the Squads miss must be `a3c2`, and the top 3 are excluded.
- Two cases have no test: a Chess960 position (Must 1), and a guard on the timeout move's cost (e.g. its mean loss in the sim, or
  a unit check that it never draws from below the floor once Must 2 lands).
