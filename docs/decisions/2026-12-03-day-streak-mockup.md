# A day streak on home: the mockup (Dec 3)

From the retention review's "one change I'd make first" (branch `review/fable-retention`) and the director's brief
(`notes/briefs/streak-mockup.md`). This is a mockup only. Eric approves it before it's built; the stills and open questions are on
branch `stills/day-streak`.

- **The count:** the XP days in a row that paid the daily reward (the ledger's `daily:<XP day>:<ledger id>` op). There's no new tracking.
  The day turns at 08:00 UTC for everyone, as XP's does. One missed day in any 7 is forgiven and adds nothing to the count; two
  missed days in a row end the streak. The rule is `dayStreak` in `packages/core/src/streak.ts` (tested), and its numbers are `STREAK` in settings.ts.
- **On home:** a block at the top of your card shows the flame, "4-day streak", today's reward ("Today +200 XP" and its crate, key or boss
  crate) and 7 days of one fixed size, greyed until played. Day 8 starts the next 7 in the same places. Its room comes from your pawn,
  so nothing outside the card moves (390 × 844: the pawn is 130 px tall where it was 167, and your tag sits beside it as on shorter phones).
- **The director's calls:** the block sits at the top of the card because "View profile" holds the bottom right, and a phone's tag sits beside the pawn to keep
  the pawn as big as it can be. Under 200 px of card (a 360 × 640 phone), the block is one row with the number and the 7 days.
- **Mockup switch:** `?streak=4` (4 days, today to play), `3t` (today played), `9`, `0` and `guest`. Without it, home is unchanged.
