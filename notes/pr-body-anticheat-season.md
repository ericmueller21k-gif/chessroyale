# Sim: a whole season of fair play, every rule at once

One simulation of fair play over 90 days: ranked 1 v 1 and 50 v 50, honest people of every level and 12 kinds of engine user, through watch, review, the pool, release, the lock and a person. Findings: `reports/anticheat-season.md`; the lane's page: `notes/anticheat/season.md`. Decision: `docs/decisions/2027-01-01-season-sim.md`.

**Players see nothing new.** No live rule, setting or server code changes: scripts, docs and one test-map line.

**What's in it**
- `packages/sim/scripts/fairplay-season-sim.ts`: the season, run inside the 1 v 1 sim (`SEASON=1`), using the server's own pure rules. Switches try rules that aren't live.
- `packages/sim/scripts/fairplay-season-report.ts`: its tables.
- `packages/server/scripts/season-parity.ts`: a small season replayed through the real server functions on the unit tests' database (`SEASON=parity`). 596 of 600 players had the same status at every step.

**What it found** (simulated)
- The crowd's deep check asks for about 40,000 searches a day per 1,000 players and has 500. Most of the gap closes by reading a position once a match, with one search.
- With nobody deciding cases, everything together beats today's rules: every-move users out 23 of 24 against 16, part-time users 18 of 36 against 9, honest players ever in review 0.1% against 14%. One seed.

**Checks changed:** none. `packages/server/scripts/**` is listed in `e2e/areas.json` as needing no browser test, and `packages/server/tsconfig.json` now checks that folder: the same two lines as #1995.

**Run here:** every package's typecheck; the whole unit suite (13,505 passed); after that only the sim script, docs and the report changed. `impact.mjs` and the unmapped check.

**Lane:** light (sim scripts and docs).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsFwNFMciyJD3tqYvu
