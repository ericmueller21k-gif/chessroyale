# The phase 2 dock clock starts fresh (Dec 6, 2026)

Eric, Dec 6 (his iPhone, the Hidden Boss online): before his first phase 2 move the dock's clock read 1:07, phase 1's bullet clock, while every board read 10:00.
Cause: `DockClock` held its last value per match object, which lives through both phases; phase 2's dock passes `undefined` (hold) before your first turn runs, so it showed phase 1's.
Fix: the hold moved into `dockClockMs` (BossDock.tsx), and a `null` clock (the phase change and phase 2's countdown, only Recluse2 passes it) lets go of it. Before your first phase 2 turn runs the dock shows no clock, as at a battle's start; your board's bank shows once it runs.
Call: fresh (nothing) over seeding the phase 2 bank, the brief's first option and the least code. Check: `boss-clock.test.ts`, "phase 2 starts fresh" (fails before: 67000, 1:07).
