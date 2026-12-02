## Flake: autochess "a pawn reaching the far end cashes in" (phone)

**The cause.** The game, not the recorder. A cashing-in pawn's 220 ms on b8 was counted from the move on the wall clock, and the fight's next move came on its own timer (300 ms in a thin fight). When no frame was drawn for a while (a loaded CI runner, or a busy phone), the pawn left, or the next move replaced the board, before any frame drew it there. A player on that phone would have missed it too. The recorder samples on `requestAnimationFrame`, which is the right measure of "drawn", so it stays as it is.

**The fix.**
- `AutoChess.tsx`: the pawn's stay starts at the first frame that draws it on its square (a `requestAnimationFrame`, then the 220 ms timer). The cash-in's `onStep` returns a promise that settles on that frame. A hidden tab draws no frames, so the wait gives up after 1.5 s (`CASH_FRAME_WAIT_MS`).
- `fight.ts`: `playFight` awaits `onStep` before the next move (its doc already said the next move waits for it), then checks `cancelled`.

**Player-visible.** None in normal play. On a phone that stalls, the landing now always shows, and the fight waits at most one frame for it.

**Checks changed (old → new).**
- `e2e/autochess.spec.ts` "a pawn reaching the far end cashes in" (phone): same assertions. New: from the moment the pawn lands, every animation frame is held back 400 ms (timers run on). On the old code that failed 3 of 3 at the same line as CI (`pawnOnB8` false). On the new code: 5 of 5 plain, and 5 of 5 with the CPU throttled 4× (CDP `Emulation.setCPUThrottlingRate`).
- `packages/app/test/autochess-match.test.ts`: new test that the next move, and the fight's result, wait for a promise `onStep` returns. It fails on the old loop.
- No check removed or loosened.

Lane: targeted (the fight loop and the Auto Chess screen). `docs/areas/autochess.md` updated.
