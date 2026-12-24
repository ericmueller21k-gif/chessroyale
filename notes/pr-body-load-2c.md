# The staging run of Dec 24: its report, the practiced restore, and two fixes to the load test

**For players:** nothing changes. No game code is touched.

**What the run showed** (`reports/load/staging-1000-dec24.md`)
- 863 of 1,000 got into a match (323 on Dec 17). The database still overloads while they arrive, but nobody lost their account load or PLAY to it.
- 48 failed on errors that weren't the game's own, most likely the new staging address still spreading: the script had started after one good answer.
- 89 were refused once at their lobby's door and never tried again, a fault in the simulated player. The nine full lobbies were missing those same 89, so eight of them waited out the minute. That's most of the 55.6 s queue.
- A restore took 17 s and its undo 12 s, with 979 accounts. The run cost about 5 cents, not the 2 estimated.

**What changes**
- `staging.sh up` waits until the address answers 20 asks at once, every 5 s, with no miss for two minutes. It gives up after about 10 minutes.
- `player.ts`: a refused socket is tried again, as the app does. "Busy" refusals, players who never got in and answers that aren't the game's own are counted apart.
- `staging.sh check` and DEPLOY.md say about 5 cents for 1,000.
- RUNBOOK.md, ROADMAP.md, the launch checklist and ops.md: the restore is practiced, on staging only.

**Checks changed:** none.

**Results:** with stand-ins only, nothing ran against Cloudflare. The old simulated player reproduces the fault (one try, then stuck); the new one comes back after two refusals. The wait passes on a steady address, starts over after a 404, and gives up on one that keeps failing, with staging deleted. `restore-db.test.ts` and `arrival.test.ts` pass (28 tests).

**Lane:** light (docs and load-test scripts).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuix7qdEpYKVnDp31v
