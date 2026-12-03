# Day streak on home: a key on day 3, a boss crate pick on day 7 (Eric's pick A)

**Lane: full** (coins, crates and the ledger: add `full-e2e`). Branch `claude/day-streak`. Stills: `stills/day-streak`, folder `build/` (9).

## What players see
- The top of home's card shows a flame and "4-day streak", 7 days that stay greyed until played (day 3 shows a key, day 7 a boss crate), and one line under them:
  "Play one full game: +200 XP" with its crate, key or boss crate, "Tomorrow: +200 XP" once today is played, or "You missed yesterday, and your streak was saved."
  The block is the same box when loading, for a guest (greyed, "Sign in to keep a streak", a tap opens sign-up), for no streak yet ("Start a streak today") and every day after.
- A tap opens "Your day streak", a short note on how it works, with the new day shown in your own time.
- The card's room comes from the pawn. Your name sits beside the pawn on phone cards of 200 to 300 px and on short computer cards (a 1024 px window).
  On cards under 200 px (360 × 640) the pawn steps aside. RANKED, PLAY and everything below stay exactly where they were.
- Day 3 of each week of the streak pays a crate key and day 7 a boss crate pick, along with that day's daily reward. The reward card adds "Day 3 of your streak: +1 crate key".
- Profiles get a "Longest streak: 12 days" line. The Handbook (XP section) gets one point.

## How it works
- The streak is the XP days in a row (08:00 UTC) with a `daily:` ledger op. One miss in any 7 days is forgiven; two misses in a row end it. Core `streak.ts`, `STREAK` in settings. No table, no migration.
- Prize op `streak:<day>:<ledger id>` (reason "streak") goes in the daily reward's batch, guarded on that attempt's own daily row (its nonce). A replay, a second game,
  two rooms at once or a retry on the next day can't pay it again. A deleted account's ledger id goes with it, so rejoining starts at day 1.
- `/api/me` adds `streak` (one read beside the others; the round-trip test is still at 5 or fewer). Public profiles add `bestStreak`, and a result's rewards add `streak`.

## Tests
- New: `server/test/streak.test.ts` (6: the weekly prizes over 14 days; once with a replay, a second game and a next-day retry; two at once on day 7; the forgiven miss; delete and rejoin; `/api/me`),
  `core/test/streak.test.ts` (8), and an e2e check in `e2e/home-layout.spec.ts` ("the day streak": one box in 5 states, the line, the note), phone and computer.
- Changed checks (none guards a rule in eric.md):
  - `home-layout.spec.ts` "your tag sits above your pawn's head": short card ≤ 189 → ≤ 300 (computer ≤ 460), with no pawn check where the pawn steps aside.
  - "phone: home fits … from 360×640": pawn ≥ 48 → pawn ≥ 48 on cards of 200 px or more.
  - `home-ranked.spec.ts` "test rank and level": parts neither page shows (the pawn under 200 px) are skipped.
  - `core/test/xp.test.ts` rewardLines: + `streak: null`, plus the streak line and readRewards checks.
- Local: typecheck; core, server and app unit tests (all passed, 6,068 + 3,363); `home-layout` and `home-ranked`, phone and computer (56 passed).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRroJyMeJcnKbkXd8HP
