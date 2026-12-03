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

**Protocol:** optional fields only on existing messages (`NetVote.fen`, `NetVote.patch`, `round.extras`) and one new server message
`extraTime` (who, until, left). Old apps ignore them. Lane: **targeted** (rules), unless the director counts `extraTime` as the
protocol's core (then full).

**Checks:** none changed or removed; added: unit `core/test/crowd-midgame.test.ts`, `chess/test/crowd-midgame.test.ts`,
`server/test/crowd-midgame.test.ts`, `app/test/handbook.test.ts` (one case); e2e `crowd-play.spec.ts`, "the 50 v 50's votes during
the game" (phone, 3.2 min locally). Typecheck, the new tests and the related ones (lobby, resign, crowd, votes, solo, handbook) pass
locally.

**Sim:** `reports/crowd-midgame.md` (Blitz, 100 games an option): a restart adds 13.8 moves (9 min in a lobby of people, 5 with one
person and bots; the card says about 7), a random opening 10.4; bots alone always play on.

**Follow-up:** the old cut clock vote (`cutClockVote`, off) is left in place: removing it changes the client's messages.

Stills: branch `stills/crowd-midgame-votes` (`built-*`: phone 428×746, laptop 1536×730).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrzXApWUgeLx1Scxf5
