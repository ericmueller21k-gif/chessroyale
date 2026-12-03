# Review: #1186, 50 v 50's mid-game votes and Extra time

Branch `claude/crowd-midgame-votes` at `f28cf96e`. Read-only review, full lane (match rules, and the protocol's new `extraTime` message).
I read the design, the PR body, the decision note and the whole diff. I ran the typecheck, the PR's new tests and the server and core unit
suites, wrote probe tests (`probes/zz-probe-midgame.test.ts` on this branch: copy it to `packages/server/test/` to run), and did four
mutation checks.

## Verdict

**Changes needed: 1 Must, 5 Should, 7 Nits.** The rules core is sound. Solo and online make the same change on the runner, the restart
follows every rule in the brief, and Extra time never comes out of the bank. The one Must is in the lobby: after a player on Extra time
picks, the turn doesn't end while a teammate who has run out of time is still connected. Fix M1 and add its test, then it can merge. The
Shoulds can go in the same PR or a follow-up.

Green on the PR: `npm run typecheck`; the 14 new unit tests and the Handbook test; `vitest run packages/server/test packages/core/test`
(159 files, 2,513 tests). I didn't run the e2e.

## Must

**M1. When the last player on Extra time picks, the board still waits while a connected teammate who's out of time hasn't picked.**
`packages/server/src/lobby.ts:1735` (`roundDone`), `:3355` (`pick`: `if (this.roundDone()) this.lock()`), `:3429-3440`
(`extendForExtraTime`).
- Extra time moves `round.deadline` out to the extra's end. `roundDone()` still waits for every connected round human to pick. A teammate
  whose own time is over and who has no extras left can't pick anymore (refused at `:3336`), but still counts as "not done". So when
  the player on Extra time picks, nothing locks. The board waits out the rest of that 30 s period for nobody, and every screen keeps
  reading "Knightowl is on extra time: N s left" for someone who has already picked.
- The same cause hits a disconnect: if the player on Extra time leaves and an out-of-time teammate is still connected, nothing locks
  either.
- This breaks the design's "How the turn ends" ("once every connected player of the side to move has picked or used up their time,
  extra time included") and the brief's "the turn ends right" and "nobody holds the board up". Before this PR it never mattered, because
  the lock always came at the latest deadline anyway.
- When it happens: whenever Extra time won and one player on the moving side has no extras left. That's exactly the idle player the
  design describes ("burns both extras... then misses as today"), who stays connected until the AFK rule removes them after 4 misses.
- **Failing case** (probe `M1`):
  1. Extra time wins. Ann and Bo are on the same side, and Bo has 0 extras left.
  2. Neither picks. At the lock, Ann's first extra starts (`round.extra = { p1: 1 }`), and Bo's late pick is refused.
  3. Ann picks 5 s into her extra time.

  Expected `phase: "scoring"`. It stays `"play"` for about 25 s more.
- **Fix:** with `crowdExtraTime` on, count a connected round human as done once their own time and their extras are both over. For
  example, a check inside `roundDone` such as
  `now > round.deadlines[id] + lateGraceMs && runner.extraTimesLeft(id) - (round.extra?.[id] ?? 0) <= 0`, after calling `extraStarted` for
  them so a due extra starts first. Then the pick at `:3355` and the disconnect at `:1382` lock at once. Add the probe as a test.

## Should

**S1. Cut players can tap the vote cards, and their own screen counts the vote.** `packages/app/src/screens/Vote.tsx:251` (`canAct`
ignores that you have no pawn, `me` is null), `packages/app/src/net.ts:1592` (`castVote` has no "still in" check), `net.ts:899-901` (the
"Keep your own vote" merge).
- The server refuses the vote (`lobby.ts:2210`). The cut player's app adds it locally anyway: the card turns on, its count goes up by 1,
  and the hint says "Vote in. Watch the crowd decide." The merge keeps it in their counts through the result.
- The design says "Players already cut watch it ... and can't vote."
- **Failing case:** online, a cut spectator at "Play on or start over?" taps Restart. When the vote is counted their screen shows a
  vote for Restart that the server never counted, and it can sit beside a different winner.
- **Fix:** `canAct` false when `mid && !me`, so the cards show greyed (eric.md: a control "shows greyed until it applies"), and the same
  guard in `NetMatch.castVote`. Solo is fine: a cut player gets no vote there.

**S2. "Knightowl is on extra time" outlives the extra time.** `net.ts:805-816` sets `extraWait`, and only the next `round` clears it
(`:761`). Neither `moved` (`:802`) nor `locked` (`:817`) does.
- After Knightowl picks, teammates keep reading "Move in. Knightowl is on extra time: 22 s left." (`Play.tsx:479`) through the scoring
  phase. Players' deadlines differ with their banks, so Knightowl's own late pick sends `extraTime` (`lobby.ts:3335` → `extraStarted`)
  and `moved` back to back. The line is stale the moment it appears.
- M1 makes it last longer, but it happens in the normal flow too.
- **Fix:** clear it on `moved` for that player and on `locked`.

**S3. The back-compat claim is wrong for the `vote` message.** The PR body says "Old apps ignore them". The new comment at
`packages/chess/src/protocol.ts:640` implies the same.
- An app from before this PR doesn't know the ids `restart` and `time`. `heldVotes` then falls back to `pregameVotes(s)[0]` (`votes.ts:387`
  on main), so during the game that app shows "Vote 1 of 1 · How are moves picked?" (Strong, Majority, Chaos) over the empty board.
- Its tap counts as Continue, Random opening or Restart on the server.
- When the vote is counted, the old app merges that pick option's patch (`crowdPick`) into its settings. Its reveal odds
  (`Crowd.tsx:526-530`) and podium label (`Podium.tsx:33`) are then wrong for the rest of the match.
- `extraTime` and `round.extras` really are ignored: an old app shows no Extra time, and its late pick is still accepted.
- Pre-launch, only a tab left open across a deploy can hit this, so correcting the PR body and that comment is enough now. At launch the
  app needs a version check, and no `hello` field carries one today.

**S4. A pick from someone outside the turn can start their own Extra time when the lock's alarm runs late.** `lobby.ts:3335` calls
`extraStarted` before the `boardOf` check at `:3338`, and `extraStarted` (`:3411`) never checks that the player is in the round.
- Who can do it: a player on the side that isn't moving, or a cut player who still has extras.
- Their pick is processed between `round.deadline + grace` and a Durable Object alarm that runs late. In that window the pick spends
  their extras, tells everyone "Bo is on extra time", and writes a deadline for them into `round.deadlines`.
- `extendForExtraTime` (`:3434`, `Math.max` over `round.deadlines`) then holds the board up to 30 s for them.
- It needs a modified client (the watching screen never sends `pick`) and a late alarm. The server never trusts the app, and the fix is
  one line.
- **Failing case:** probe `S1`. Probe `S1b` shows that with the alarm on time nothing happens.
- **Fix:** `extraStarted` returns at once unless `round.deadlines[playerId] !== undefined` and the player is alive.

**S5. Tests that stay green when the change is broken.** I removed one guard at a time and reran the 14 new unit tests:

| Guard removed | New tests |
| --- | --- |
| Cut players can't vote (`lobby.ts:2210`) | all green |
| A disconnected player never starts Extra time (`lobby.ts:3418`) | all green |
| No vote when no person is still in (`lobby.ts:2201`) | all green |
| Extras only for players still in (`runner.ts` `grantExtraTime`) | caught |

- Nothing tests Double time or Random opening online, a tie, or a disconnect during Extra time.
- One assertion can't fail: `packages/server/test/crowd-midgame.test.ts:150`,
  `expect(L.core.record.round?.picks.p2?.move ?? L.core.record.phase).toBeTruthy()`. The phase is always a non-empty string.
- **Add:** M1's probe (after the fix); `P3`, a player on Extra time who disconnects locks the turn; `P4`, no person still in means no
  vote; a cut player's vote is refused. `P3`, `P4` and `P6` (a Durable Object restored mid Extra time) pass on the PR today and are in the
  probe file.

## Nits

- **N1.** At `lobby.ts:3401-3405`, `lock()`'s doc comment ("Picks are locked: ask the host's browser...") now sits above
  `extraStarted`'s, so `lock()` has none and that block describes the wrong function. Likewise `styles.css:2789`: the Extra time block went
  in between "/* Your last 5 seconds. */" and `.board-clock.urgent`.
- **N2.** `votes.ts:381`: `DEFAULT_MOVE_CLOCK = 20` duplicates `CROWD_SETTINGS.moveClockSeconds`. Read it from settings.ts, since every
  tunable lives in one settings file.
- **N3.** The internal handbook's clock line (`faq-content.ts:345`, "No move can go past its cap") now has an exception: Extra time. The
  comment at `faq-content.ts:304` ("The two votes during the game... midgameLines") sits above unrelated code.
- **N4.** An app that misses the counted vote message (a page reload, or a phone offline right then) never learns the restart's
  `crowdStageFrom`. The app gets vote-made settings only from vote messages (`net.ts:896`). Its top bar then counts "cut in N" from move
  14 and reads "23 v 23 next" for the whole stage. The pre-game votes' patches have the same gap today (a reload loses `openingMoves` and
  `crowdPick`). Worth a line in the follow-up with the old cut clock vote: send the settings that matter with `round`.
- **N5.** `midVoteAfter` (`lobby.ts:2201`) counts disconnected people, so a vote can run its 14 s with nobody there to see it. It's a
  fixed time, so it never holds the board. Checking `h.connected` would skip it.
- **N6.** `Play.tsx:131` starts the extra from `now - lateGraceMs`. For 300 ms after your move's deadline the clock reads 0 before the
  extra's 30 appears. It could show the extra from the deadline and still accept a pick within the grace.
- **N7.** On a reconnect, the watching side loses `extraWait` and the moved `phase.deadline` (`extraTime` isn't a phase message), so
  their timer reads 0 while the board waits.

## Checked and fine

- **Solo and online agree.**
  - Both call `MatchRunner.applyMidgame`.
  - `extraTimeAt` counts from the player's own deadline, by the same grace, in the lobby (`extraStarted`), in solo (`timeUp`, `score`)
    and in the app (`Play.tsx`).
  - The lobby spends extras at the lock, solo in `score`.
  - `applyRound` caps the bank's charge at `allowedMs`, so Extra time never comes out of the bank. `BoardClock`'s `paidUntil` shows the
    same.
- **The restart.**
  - It starts a new board generation.
  - The cuts follow the new board's move numbers: 36 plies to the next cut from the start, 28 from a random opening (tested).
  - Banks refill for everyone still in. Scores, streaks, power-ups and misses are kept.
  - The opening allowance comes back by itself, because it reads the board's own move number.
  - Random opening draws from the match's seeded random source and skips every family the match has had, including its own start.
  - In Freestyle the middle option is a new shuffle and Restart is the same shuffle. White moves first.
- **Ties and empty votes.** `tallyVotes` draws among the tied options only, from the seeded source. Nobody voting gives the left option.
  With no person still in there's no vote (probe `P4`; solo checks `you.alive`).
- **Disconnects.** During a vote nothing waits, since the vote runs a fixed 10 s. A disconnected player never starts an extra. A player on
  Extra time who disconnects locks the turn when everyone else here has picked (`P3`). A Durable Object restored mid Extra time keeps the
  pick and the spend (`P6`).
- **Gaming Extra time.** Only the player's own pick time grows. They don't see teammates' picks until they pick (`sendTally`), teammates'
  picks are final, and bots never use it. The other side gains only time to look.
- **The old cut clock vote** is left alone. `voteNext`'s `!mid` guard keeps a vote during the game from starting pre-game vote 2.
- **Eric's answers are built:** the pre-game vote's empty board in the game board's place with no blur, the pieces dropping back in, both
  sides voting together, "Extra time" on screen, and both extras allowed on one move.
- **The Handbook.** The two lines read from the settings and follow the writing rules. The internal handbook was regenerated; it also
  carries main's "Hollow's Smog" refresh, as the PR body says.
- **The lane.** I agree with full: a new server message and a mode's rules.
