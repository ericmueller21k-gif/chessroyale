Fixes the main flake in `e2e/boss-side.spec.ts:473`, "the God King whole inside every box that clips him…" (desktop, 2560 × 1440: `his sword raised`, received `["idle"]`; main d1939782, run 48136502968, passed on its retry).

## What changed
- **Cause:** the raise starts when the round's result lands, after the engine finds his move (`Crowd.tsx`, the command's `startAt` is `start + landAt`). The test sampled a fixed 2.5 s from the "Play move" tap, so a slow engine search on a busy runner left the sample with only `idle`. The game is right, and the retry's trace shows `idle → raise → raised` at every size.
- **Fix (test only):** after the tap, poll the dock's `data-anim` every 50 ms, for up to 30 s, until it reaches `raise`, then run the same 2.5 s sample.
- Decision note: `docs/decisions/2026-12-08-gk-sword-flake.md`.

## Player-visible changes
None.

## Checks changed (old → new)
- `boss-side.spec.ts` "whole inside every box": the sword-up sample started at the tap → it starts once his raise begins, within 30 s. It still fails if Play move never raises his sword, and the right-edge, clip and menu-above checks are unchanged.

## Proof
- That test ×20 on desktop (`--repeat-each 20 --project desktop -g "whole inside every box"`, 4 workers at once for extra CPU load): 20 passed, none flaky.
- `npm run typecheck`: passes.

Lane: light (one e2e check, no game code).
