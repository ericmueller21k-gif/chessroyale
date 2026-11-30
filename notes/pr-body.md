## Flake at its cause: Boingo's pie test let the boss mate it

**Lane:** light (test only: `e2e/boss-powers.spec.ts`, plus a decision note).

**What happened.** Main's full run on 62cdbf9e (shard 7, phone): "Boingo's pie" passed only on its retry. The first attempt's
page shows "Defeat, Boingo the Clown wins" after 7 of the test's moves, so line 397's wait for your turn saw `results`.
That was before the 12-move cap, with a 60 s move clock and the Last Stand off, so the boss mated.

**Cause.** The test picked its own moves: its plan (e4, Nc3, a3, h3, a4, h4, d4, …), then any free move, with no mate guard.
The plan's idle moves guard nothing. For example, 1.e4 e5 2.Nc3 Bc5 3.a3 Qh4 4.h3?? Qxf2# (checked with chess.js). It is the
same story as recluse's a-pawn on Nov 20, which is why the shared `pickMove` (helpers.ts) exists.

**Fix.** The move now goes through `pickMove`: the plan's next free move is preferred, and a move that lets him mate at once
is never picked while another free move doesn't. In that line it plays 4.d4. The free set is unchanged (not the splatted
piece, not onto the squares behind it, not a move already played, and only moves the game allows).

**Changed checks (old → new):** none. Every expectation is unchanged; only how the test picks its own move changed.

**Runs.** `npx playwright test e2e/boss-powers.spec.ts -g "Boingo's pie" --project phone --repeat-each 10 --retries 0`
under the e2e lock: 10 passed. With `PIE_DEBUG`, 8 runs froze a piece (`due` 1, `froze` 1). In 2 runs only one pie came in 8
turns (`due` 0), which the test already allows. Typecheck of `e2e` is clean.

Decision: `docs/decisions/2026-11-30-flake-pie.md`.
