# 50 v 50: two votes during the game (Eric, Dec 3)

**For players**
- After the first cut, everyone still in votes **"Play on or start over?"**: **Continue**, **Random opening** (in a Freestyle game
  **New shuffle**) or **Restart**. Under it: "Your score stays the same whatever wins." The restart cards say how much longer
  ("Start over from the beginning, about 7 min longer", by the clock). A restart is a new game on the board: everyone keeps their
  score, streak and power-ups, banks refill, the cuts stay at their move numbers, and the opening allowance applies again.
- After the cut to 4 a side: **"How much time from here?"**: **Same time**, **Double time** ("Up to 30 s a move instead of 15": every
  clock doubled) or **Extra time** ("Two extra 30 s each, for when your time runs out").
- Both votes are the pre-game vote's own pawn board, empty, over the game's board (Eric: "a fake board overlay on top of the real
  board"); 10 s, then the result, and the game's pieces drop back in.
  Only people still in vote (bots don't; nobody: the left option). Cut players watch: "The players still in are voting."
- Extra time starts by itself when your move's time runs out (both can go on one move). The clock turns amber with a dot for each
  one left, and your bank doesn't pay for it. The status line reads "You're on extra time. Pick before it runs out."; teammates see
  "Move in. Knightowl is on extra time: 24 s left." and the other side "Knightowl is on extra time. 24 s left."
- Handbook: two lines in 50 v 50; the internal handbook regenerated (it also refreshed one stale boss-token line from main).

**How:** `CROWD_MIDGAME` (settings.ts, one block); `midgameVote` / `midgameVoteAfter` (votes.ts); `MatchRunner.applyMidgame`
(restart, double, extra); `extraTimeAt` (core: lobby and solo count it the same); the lobby's `startMidVote` / `endMidVote` /
`extraStarted`; solo's `startMidVote` / `timeUp`; `VoteScreen` over the position; `BoardClock`'s extra time.

**Protocol:** optional fields on existing messages (`NetVote.fen`, `NetVote.patch`, `round.extras`) and two new server messages:
`extraTime` (who, until, left) and `midVote` (a vote during the game, the same fields as `vote`). An app from before this PR ignores
both. It shows no vote during the game and stays on the cut's screen until the next move, and it shows no Extra time (its late pick is
still accepted). It doesn't learn a restart's stage count until it reloads.

**Checks:** changed: `server/test/crowd-midgame.test.ts` (see "Review fixes"); none removed. Added: unit `core/test/crowd-midgame.test.ts`, `chess/test/crowd-midgame.test.ts`,
`server/test/crowd-midgame.test.ts`, `app/test/handbook.test.ts` (one case); e2e `crowd-play.spec.ts`, "the 50 v 50's votes during
the game" (phone, 3.2 min locally). Typecheck, the new tests and the related ones (lobby, resign, crowd, votes, solo, handbook) pass
locally.

**Sim:** `reports/crowd-midgame.md` (Blitz, 100 games an option): a restart adds 13.8 moves (9 min in a lobby of people, 5 with one
person and bots; the card says about 7), a random opening 10.4; bots alone always play on.

**Follow-up:** the old cut clock vote (`cutClockVote`, off) is left in place: removing it changes the client's messages. With it,
send the settings that only votes carry (`crowdStageFrom`, the pre-game votes' patches) with `round`, so a reload keeps them (the
review's N4). Without Extra time, a player whose bank ran out still holds the turn to the latest deadline, as before this PR.

Stills: branch `stills/crowd-midgame-votes` (`built-*`: phone 428×746, laptop 1536×730).

**Review fixes** (the review of this PR: 1 Must, 5 Shoulds, 7 Nits; decision note `docs/decisions/2026-12-03-midgame-votes-review-fixes.md`)
- **M1, the turn that waited for nobody:** a player here whose own time and extras are both over now counts as done
  (`pastExtraTime` in `roundDone`, only with Extra time on). The last pick on Extra time, or that player leaving, locks the turn at once.
  An extra that's due but not started yet (a late alarm) still counts as time left.
- **S1, cut players' votes:** the cards show greyed for someone cut (`canAct` in Vote.tsx), and `NetMatch.castVote` refuses them, as the
  server does, so their screen never counts a vote that wasn't counted.
- **S2, "Knightowl is on extra time" after the fact:** the app keeps each player on Extra time until they move (`moved`) or the turn
  locks, and shows the latest one still on it.
- **S3, old apps:** the claim was wrong. The simplest safe route was its own message: the votes during the game now go out as `midVote`,
  which an old app ignores, so it never shows its first pre-game vote or takes that vote's settings. The protocol comment and this body say
  so; no version check is needed.
- **S4, Extra time from outside the turn:** `extraStarted` returns at once for anyone without a deadline this turn or who isn't still in.
- **S5, tests:** every guard the review removed is now caught (each re-checked by undoing it: see Checks).
- **Nits:** N1 the comments back in place (lock's doc comment, the CSS's "last 5 seconds"); N2 the vote's default clock read from
  `CROWD_SETTINGS`; N3 the internal handbook's clock line names Extra time as the one exception and says the turn ends once nobody left can
  pick (regenerated); N5 no vote when nobody still in is here; N6 your extra shows from your move's deadline, so the clock never reads 0
  in the grace; N7 back mid-turn, the Extra time running is sent again after the round's message. N4 (settings that only votes carry are
  lost on a reload) is left for the follow-up below.

**Checks changed by the review fixes**, old → new:
- `server/test/crowd-midgame.test.ts`, the first test: the votes during the game read from `vote` messages → from `midVote` messages, plus
  a check that no `vote` message carries one.
- `server/test/crowd-midgame.test.ts`, Extra time: `picks.p2?.move ?? phase` truthy (it couldn't fail) → `picks.p2` defined.
- Added in `server/test/crowd-midgame.test.ts`: M1 (the last pick, and that player leaving), a due extra still counts as time left, S4,
  a player on Extra time who leaves, a player away never starts one, N7, a lobby restored mid Extra time, no vote with nobody still in,
  N5, a cut player's vote refused, Double time online. Each fails with its fix undone (M1, S4, N5, N7, S3 and the three guards from the
  review's table).
- Added `app/test/crowd-midgame-net.test.ts`: S1 (`castVote`), S2 (`moved`, `locked`), S3 (`midVote` shown). Each fails with its fix
  undone. The greyed cards in Vote.tsx have no test of their own: that needs an online e2e with a cut player.
- Typecheck; `vitest run packages/server/test packages/core/test` plus the new and related app and chess tests: 162 files, 2,560 tests.


https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR


Lane: full (a new server message `extraTime` in the protocol; rules of a mode): full-e2e and an independent review.

---
_Generated by [Claude Code](https://claude.ai/code)_
