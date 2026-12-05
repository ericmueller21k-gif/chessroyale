# Flake: solo-log-honest.test.ts:70, a 50 v 50's restart vote missing on CI

Model Opus, effort **medium** (one test flake, a clear symptom). Branch `claude/flake-solo-log-restart` from `main`. Targeted lane.

**What happened:** PR #1274's `unit` job (run 47550589335, Dec 5 17:55) failed
`packages/app/test/solo-log-honest.test.ts:70` ("a 50 v 50 from a Freestyle start, started over after the first cut on a new
shuffle"): `expected [ 'pick', 'start', 'speed' ] to include 'restart'`. The re-run passed, and it passes 3 of 3 locally. #1274 doesn't
touch it, and it's held until this is fixed (a pass on retry counts as red).

**Find the cause** (CLAUDE.md: fix the cause, never add a checker, never skip a test). The test plays a solo crowd match with fake timers
and a real engine and expects the mid-game "restart" vote after the first cut. Likely suspects: the game ends before the first cut on some
engine answers (the user's move is "the last legal move"), or the vote's window passes between the 250 ms timer steps under load, or
the restart vote is skipped by a rule (bots skip, `voteBotSkip`), or the engine's time under CPU load changes what happens. Reproduce it
under load first (for example, run it 20 times in parallel with `stress` or several vitest workers) and show the failure, then show the
fix passing the same way.

**Deliver:** the fix (test or game, whichever holds the cause; if it's the game, say what players would have seen), the reproduction
numbers before and after, a five-line decision note, and a short PR title and body at the end of your report. Push; don't open the PR.
Commit messages end only with `Claude-Session: <your session URL>`.
