- **Checks changed (Dec 8, the rides test's riders wait):** `town.spec.ts` "rides…": the other riders' poll 30 s -> 90 s (it now logs how
  long it took), the test's time 180 s -> 300 s. Why: another's rider is listed once its frames are composed, one job an animation frame
  (Moon's Ride: 84 jobs); CI's software-GL phone drew one every 0.35 s on run 48140549196 (both tries short by a frame or two; the retry
  then ran out of test time 1 s into its last town load, no stall). `docs/decisions/2026-12-08-riders-wait.md`.
  Ran: that test x16 phone, 2 workers (14 passed; riders 8.6 to 10.3 s every run; 2 hung at the Dozer's sound read, `heard`, an
  untouched step: see the note), typecheck.
