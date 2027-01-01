# Fair play: real players' games for the case reader to learn from and be tested on

**What:** scripts that find honest people's games in Lichess's public database (June 2026, CC0), choose whose are read, and score them as our 1 v 1 judge does. Sims only: nothing here runs in the game. `docs/decisions/2026-12-31-case-reader-people.md`.

- `anticheat-people/find.ts` finds players no earlier run could have drawn.
- `anticheat-people/plan.ts` draws them (evenly over ratings and clocks), splits them by player into learn, choose and exam, leaves out accounts Lichess marked or closed, and writes each part's plan and its sealed player table. 250 choose players are kept for one 50 v 50 test.
- `anticheat-people/score.ts` scores a part on GitHub's runners: the judge, Maia at several strengths, and a second engine for one player in three. Every result is sealed to its readers' keys.
- `anticheat-real/judge.ts` and `scan.ts` gain options for this. Without them, both take the same path as before.

**Privacy:** players are random numbers. No name, mark or downloaded data is in this branch.

**Player-visible changes:** none.

**Test checks changed or removed:** none. Added: `packages/sim/test/anticheat-people.test.ts` (5 tests).

**Checks run:**
- Before merging main in: the app, server and core unit tests and the new ones: 10,490 passed, 4 skipped.
- After merging main (Jan 1): typecheck, the anti-cheat package's tests and the new ones, and the e2e file map.
- End to end: 182 sides scored locally, 181 good and 1 error.

**Known limit:** the shared Lichess reader drops a move that has a draw offer written beside it, so that side comes out as an error (1 of 182). It wasn't changed because the drawn games are checked against its output.

**Lane:** full, with an independent review (the brief asks for it). Please look hardest at `plan.ts`: that no player can be in two sets, and that a plan never gives away who was marked.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRshoMrTsGtJPryYBTB
