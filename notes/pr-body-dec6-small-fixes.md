## Two small fixes (Dec 6)

**1. The Hidden Boss's phase 2 dock clock starts fresh** (Eric, Dec 6: the dock read 1:07 while every board read 10:00).
`DockClock` held its last value per match, and the match lives through both phases, so before your first phase 2 turn ran the dock
showed what was left of phase 1's bullet clock. The hold moved into `dockClockMs` (BossDock.tsx), and a `null` clock (the phase
change and phase 2's countdown; only Recluse2 passes one) lets go of it. Note: `docs/decisions/2026-12-06-dock-clock-phase2.md`.

**2. The Dice Block's follow-ups** (#1305's delta review): a Hollow case in the tower-dice sweep guards his dark in the runner's
`hidden` (fails with `r.darkSquares()` removed: seed 1474, Moonbeam on c5), and the sweep's wall-clock check is gone.

**What players see:** in phase 2 the dock shows no clock until your first turn runs, then your board's bank (10:00), never phase 1's time.

**Checks changed (old → new):**
- `packages/app/test/boss-clock.test.ts`: added "phase 2 starts fresh" (fails before the fix: 67000, 1:07).
- `packages/chess/test/tower-dice.test.ts`: added "Hollow's dark"; removed `expect(Date.now() - t0).toBeLessThan(150_000)`.
- No guard test in docs/rules/eric.md touched. No e2e changed (the clock check is a unit test).

Lane: targeted (BossDock logic). Ran: typecheck, `boss-clock.test.ts` (8), `tower-dice.test.ts` (17).
