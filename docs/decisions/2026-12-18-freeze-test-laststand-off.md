# The Freeze test runs without the Last Stand (Dec 18, 2026)

- **What failed:** `e2e/boss-powers.spec.ts` "the gingerbread man (Freeze)", desktop, on #1509 and #1525: FREEZE! never showed. Both
  failing pages show "Your move." with the 6th move barred ("✕ Qe2", "✕ d4") and the God King fallen.
- **Cause (the test):** `freezeCanCome` (Dec 17) keeps only moves after which no reply of the boss leaves just the king to move: 3 of 31
  and 7 of 32 in those positions, so the 6th move was often a blunder. The God King's Last Stand took it back, as the rules say, and
  the test never played the re-pick.
- **Fix:** the test loads with `?laststand=0` (`lastStandFrom: 999`), as every other solo test in the spec does. It doesn't test the Last
  Stand (`formats.spec.ts` does). The game is unchanged; the guarded banner checks (your pawn, no God King) are unchanged.
