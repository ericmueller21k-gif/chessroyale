# Fair play: real players' games for the case reader to learn from and be tested on

**What:** scripts that find honest people's games in Lichess's public database (June 2026, CC0), choose whose are read, and score them as our 1 v 1 judge does. Sims only: nothing here runs in the game. `docs/decisions/2026-12-31-case-reader-people.md`.

- `anticheat-people/find.ts` finds players no earlier run could have drawn.
- `anticheat-people/plan.ts` draws them (evenly over ratings and clocks), splits them by player into learn, choose and exam, leaves out accounts Lichess marked or closed, and writes each part's plan and its sealed player table. 250 choose players are kept for one 50 v 50 test.
- `anticheat-people/score.ts` scores a part on GitHub's runners: the judge, Maia at several strengths, and a second engine for one player in three. Every result is sealed to its readers' keys.
- `anticheat-people/fill.ts` scores the moves that batch passes over, for a reader that needs every move (version 1's second reading). On 174 moves already scored, it gave identical numbers.
- `anticheat-real/judge.ts` and `scan.ts` gain options for this. Without them, both take the same path as before.
- **Clock error fixed** in judge, scale, slow, timing and anchored: a tournament player who gives up the increment for half the clock had it added to every think time. One shared function now, `clocksOf` in `anticheat-real/common.ts`.
- **Memory error fixed** in `scan.ts`: each kept game held on to the 35 MB of text its player's name was cut from, which crashed the second batch. Both readers give identical games on one shard (517 sides); a whole process now peaks at 1.4 GB.

**Privacy:** players are random numbers. No name, mark or downloaded data is in this branch.

**Player-visible changes:** none.

**Test checks changed or removed:** none. Added: `packages/sim/test/anticheat-people.test.ts` (7 tests).

**Checks run:**
- Before merging main in: the app, server and core unit tests and the new ones: 10,490 passed, 4 skipped.
- After merging main (Jan 1): typecheck, the anti-cheat package's tests and the new ones, and the e2e file map.
- After the clock fix: typecheck of `packages/sim` and the new tests. 7 real sides scored again: only the 3 that had given up an increment changed, by exactly their increment.
- After the memory fix: the same two checks. The new test fails on the old reader.
- End to end on GitHub's runners: 19,380 sides (runs 53063231357, 53090161755, 53098661825), 19,036 good, none missing.

**Known limit:** the shared Lichess reader drops a move that has a draw offer written beside it, so that side comes out as an error (up to 344 of 19,380, 1.8%). It wasn't changed because the drawn games are checked against its output.

**Lane:** full, with an independent review (the brief asks for it). Please look hardest at `plan.ts`: that no player can be in two sets, and that a plan never gives away who was marked.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRshoMrTsGtJPryYBTB
