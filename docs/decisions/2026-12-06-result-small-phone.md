# The result screen on a short phone, and the king attack inside the gutter (Dec 6, 2026)

The director's brief, from the tower tickets note (2026-12-05-tower-tickets.md, item 12): at 360 × 640 a Battle Tower floor's result with
two quest rows ended 36 px below the screen. Eric's rules: nothing hidden, nothing shifts; 16 px screen gutters.
- **Short phones.** `@media (max-width: 899px) and (max-height: 650px)` in end-screen.css (650, not 700: an iPhone 13 in Safari shows 390 × 664 and keeps the full spacing, Eric's 8 px floor on the end pages): `--es-gap` 12 → 6, `--es-gap-in` 6 → 4, the
  screen's foot 14 → 8, the XP bar 80 → 68 (its insides), quest rows 42 → 38. Every box is still there in the same order; only 360 × 640
  among the key sizes is that short. Measured at 360 × 640 with two quest rows (Hollow, a loss): the rewards end at 610 (667 before), the
  page is 720 tall (791). The tower floor's result shares that block above its line and button, so its button moves up the same 57 px plus
  one smaller gap and ends about 27 px inside the screen.
- **Call made:** the plain boss battle's result (two stacked buttons, the bigger boss row) still runs 80 px below at 360 × 640 with two quest
  rows. The rest would mean putting Play again and Home side by side (Eric's Nov 25 stacked buttons) or drawing the boss and your pawn
  about half as big, so it was left for the director and Eric.
- **The king attack.** On a loss `--rd-l` (ResultDuo) takes the larger of his figures' and his attack's leftward reach, so the row stands
  his whole attack inside the gutter the way it does his figure. Hollow's arm swung 4 px past the edge at 390 before. Now every boss's
  attack starts at 16 px or more at 390 and 360. Where the row is tight the pair is drawn a little smaller on a loss.
- Checks: `e2e/boss-result.spec.ts` (the defeat: the attack's painted left ≥ 16 on every frame); `e2e/quests.spec.ts` (two quest rows at
  360 × 640: one 6 px gap, the rows' foot ≥ 50 px higher than at 360 × 701).
