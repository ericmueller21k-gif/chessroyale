# The God King's sword check waits for his raise (Dec 8, 2026)

- **What happened:** `boss-side.spec.ts` "the God King whole inside every box…" saw only `idle` at 2560 × 1440 on main d1939782 (run 48136502968), then passed on its retry.
- **Cause:** his raise starts when the round's result lands (`Crowd.tsx`, the command's `startAt` is `start + landAt`), which comes after the engine finds his full-strength move. The test sampled a fixed 2.5 s from the tap, so a slow search on a busy runner left the sample with only `idle`. The game was right.
- **Fix (test only):** wait up to 30 s for his `data-anim` to reach `raise`, then sample 2.5 s as before. If Play move does nothing, the wait still fails, and the edge and menu checks are unchanged.
