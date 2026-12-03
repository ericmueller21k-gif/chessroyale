# Day streak on home: a key on day 3, a boss crate pick on day 7 (Eric's pick A)

**Lane: full** (coins, crates and the ledger: add `full-e2e`). Branch `claude/day-streak`, main merged in (#1204, #1210). Stills: `stills/day-streak`, folder `build/` (9).

## What players see
- The top of home's card shows a flame and "4-day streak", 7 days that stay greyed until played (day 3 shows a key, day 7 a boss crate), and one line under them:
  "Play one full game: +200 XP" with its crate, key or boss crate, "Tomorrow: +200 XP" once today is played, or "You missed yesterday, and your streak was saved."
  The block is the same box when loading, for a guest (greyed, "Sign in to keep a streak", a tap opens sign-up), for no streak yet ("Start a streak today") and every day after.
- A tap opens "Your day streak", a short note on how it works, with the new day shown in your own time.
- The card's room comes from the pawn. Your name sits beside the pawn on phone cards of 200 to 300 px and on short computer cards (a 1024 px window).
  On cards under 200 px (360 × 640) the pawn steps aside. RANKED, PLAY and everything below stay exactly where they were.
- Day 3 of each week of the streak pays a crate key and day 7 a boss crate pick, along with that day's daily reward. The reward card adds "Day 3 of your streak: +1 crate key".
- Profiles get a "Longest streak: 12 days" line. The Handbook (XP section) gets one point.

## With #1204 (solo pays little): the call
- **A solo device game counts as the day's "one full game"** (it pays the daily reward), **but its key or boss crate pick waits**, paid as #1204 pays levels: games that earn coins pay the owed ones,
  oldest first, `SOLO_PAY.waitingPerGame` (2) a game beside their own. Why: a solo-only player or a script would otherwise get a boss crate pick a week with no checked game; all at once,
  a months-long device streak cashes in with one room game (#1204's S2); dropping it costs honest players who play solo on day 7. Days before `STREAK.prizesFrom` (Dec 3) owe nothing.
- New text: the device game's card, "Day 7 of your streak: the boss crate comes with your next game that earns coins." (or "within your next 2 games that earn coins");
  the room game's, "Days 3 and 7 of your streak: +1 crate key · +1 boss crate"; the note, "A game that earns no coins keeps your streak going, and its prize comes with a later game
  that does."; the Handbook, "A streak day's key or boss crate from one of these games waits the same way." Decision: `docs/decisions/2026-12-03-streak-prizes-wait.md`.

## How it works
- The streak is the XP days in a row (08:00 UTC) with a `daily:` ledger op. One miss in any 7 is forgiven; two misses in a row end it. Core `streak.ts`, `STREAK` in settings. No table, no migration.
- Prize op `streak:<day>:<ledger id>` (reason "streak"), paid right after the game that paid that day's daily reward (`payStreak`, one read, beside `payLevels`), with any owed. One op a day,
  so a replay, a second game, two rooms at once or a retry can't pay it twice; a failure leaves it owed. A deleted account's ledger id goes with it, so rejoining starts at day 1.
- `/api/me` adds `streak` (one read beside the others; the round-trip test is still at 5 or fewer). Public profiles add `bestStreak`, and a result's rewards add `streak` (its days).
- The owed scan and the longest streak reuse one day set and count on along a run of played days: about 0.04 ms for a year of days.

## Tests
- New: `server/test/streak.test.ts` (10: the weekly prizes; once; two at once; the forgiven miss; delete and rejoin; `/api/me`; and, for #1204, 14 device-only days paying no key or pick,
  then room games paying them 2 a game, a device morning and a room evening on day 7, `prizesFrom`), `core/test/streak.test.ts` (8), and an e2e check in `e2e/home-layout.spec.ts`
  ("the day streak": one box in 5 states, the line, the note), phone and computer.
- Changed checks (none guards a rule in eric.md):
  - `home-layout.spec.ts` "your tag sits above your pawn's head": short card ≤ 189 → ≤ 300 (computer ≤ 460), with no pawn check where the pawn steps aside.
  - "phone: home fits … from 360×640": pawn ≥ 48 → pawn ≥ 48 on cards of 200 px or more.
  - `home-ranked.spec.ts` "test rank and level": parts neither page shows (the pawn under 200 px) are skipped.
  - `core/test/xp.test.ts` rewardLines: + `streak: null`; the streak's `{ day }` → `{ days: [] }`, plus the waiting line, the days-that-waited line and readRewards checks.
- Local: typecheck; core, server and app unit tests (6,092 passed); `home-layout` and `home-ranked` on phone (29 passed).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtKbug3P1NnJokMWTA
