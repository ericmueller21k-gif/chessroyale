## Squads final test: read the clocks before the final can end on its own

**Cause.** `e2e/squads.spec.ts` "a test lobby straight at the final" failed once on #1324 (run 47923633111, shard 13, desktop) and once on main (d68874aa, Nov 26). Its diagnostic said `clocks [null ×8]; lobby results; final show at ply 4, {"winner":0,"points":[1,0],"how":"boards"}`. The final is a single board, so a mate on it decides the match at once (`matchResultOf` in `packages/chess/src/squads/match.ts`, how "boards"). The lobby then goes to its results and the team clocks go with it. Tess picks random legal moves, so the fool's mate (ply 4) can happen, and the test waited for ply 4 before reading the clocks.

**Fix (test only).**
- The test lobby starts the final from the normal position (`?fen=`, the existing test switch), whatever the bots' Start vote says. A random opening could put a mate closer.
- The test waits for ply 2 (each side's picks and the reveal), so two more halves (seconds of picks each) must be played before any mate can come.
- Before reading the clocks it checks the final has no result yet, and every check carries the diagnostic message.
- After Next round, it checks the final's result is `how: "admin"` (decided by material). A final that ended on its own mate can no longer pass as "Next round ends it".

**Player-visible changes.** None.

**Checks changed (old → new).** `squads.spec.ts` "straight at the final":
- the wait: ply ≥ 4 → ply ≥ 2, from the normal start;
- new: the final has no result when the clocks are read;
- new: after Next round, the final's result is "admin".
The 8 clocks, the final's 2 clocks, the results and the no-rewards checks are unchanged.

**Lane.** Light (one spec). Ran `-g "straight at the final" --repeat-each 5` on both projects: desktop 5/5 passed; phone skips by design (the spec is server-only, once per run). `npm run typecheck` passed.

Decision: `docs/decisions/2026-12-07-squads-final-mated.md`.
