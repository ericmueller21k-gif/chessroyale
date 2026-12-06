# Phase 2's board on a phone: bigger (Dec 6)

Eric, Dec 6, on his iPhone: "our chessboard is still too small... we can definitely shrink down the 3 other boards by quite a bit, since they're not really useful for us to see anyway... make our board fit a lot more space."

- Changed `PHONE` in `packages/app/src/screens/Recluse2.tsx` from `{ tag: 0.06, mini: 0.26, big: 0.65 }` to `{ tag: 0.045, mini: 0.14, big: 0.78 }`.
- Your board is now 0.78 of the square (was 0.65: 20% wider); the three small boards are 0.14 (was 0.26); the tag row is 0.045 (was 0.06).
- Call: `big` stays at 0.8 at most, so the room at its right keeps at least `big / 8` for the hearts. The director's call (Dec 6): 0.78, not 0.8, so the gap between the rows, where a watched board's name sits, stays 0.035 of the square (was 0.03); at 0.8 it was 0.005 and the name would cover the small boards.
- `DESK` (the computer layout) is unchanged; a guard test covers it.
- Checks: typecheck, `recluse-phase2.test.ts` and `nothing-twice.test.ts` pass; `e2e/recluse.spec.ts -g "phase 2"` on phone passes (3 passed, the computer one skipped on phone). No check changed.
