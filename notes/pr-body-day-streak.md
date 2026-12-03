# Day streak on home: a key on day 3, a boss crate pick on day 7 (Eric's pick A)

**Lane: full** (coins, crates and the ledger: add `full-e2e`). Branch `claude/day-streak`, main merged in (#1204, #1210, #1218, #1216). Stills: `stills/day-streak`, `build/` and `review-fix/` (6).

## What players see
- Home's card: a flame and "4-day streak", 7 days greyed until played (day 3 a key, day 7 a boss crate), and a line: "Play a game today: +200 XP" with its prizes, "Tomorrow: +200 XP",
  or "You missed yesterday, and your streak was saved." One box loading, for a guest ("Sign in to keep a streak", a tap opens sign-up), with no streak ("Start a streak today") and after.
  A tap opens "Your day streak": the rule (15 of your own moves; a game against bots or a boss on your own must also last a little while), the prizes, the forgiven day, the new day's hour.
- Short phone cards (under 200 px: 375 × 667, 360 × 740/780) keep every part, smaller: words, ⓘ, line, the days' names and a pawn of 30 to 72 px. **For Eric:** under 90 px
  (360 × 640's 73) one row keeps the words and the 7 days; the line, names, ⓘ and pawn need about 95 px. On the 95 px card a name too long for one line ends in "…".
- Day 3 of each week of the streak pays a crate key, day 7 a boss crate pick; the card says "Day 3 of your streak: +1 crate key". Profiles end the level line with "· 🔥 12" ("Longest streak: 12 days" read aloud), so the mockup's sizes hold. Handbook: two points.

## With #1204 (solo pays little): the call
- **A device game, a Boss Battle party or a raid of one counts for the streak, but its key or pick waits**, as #1204's levels do: games that earn coins pay the owed ones, oldest first,
  2 a game beside their own. Why: otherwise a script gets a boss crate pick a week with no checked game; all at once, a long device streak cashes in with one room game (#1204's S2).
  Days before `STREAK.prizesFrom` (Dec 3) owe nothing. New text: "Day 7 of your streak: the boss crate comes with your next game that earns coins." (or "within your next 2 games…"),
  "Days 3 and 7 of your streak: +1 crate key · +1 boss crate". Decision: `docs/decisions/2026-12-03-streak-prizes-wait.md`.

## How it works
- The XP days in a row (08:00 UTC) with a `daily:` op; one miss in any 7 forgiven, two in a row end it. Core `streak.ts`, `STREAK`. No table, no migration.
- Prize op `streak:<day>:<ledger id>`, paid right after the game that paid that day's daily reward (`payStreak`, one read, beside `payLevels`), with any owed; once per day.
  A day written late (its daily row after a later day's: rowid order) keeps the streak but pays no prize (the review's S1: two "day 7" picks before).
- #1218's first daily key and the day-3 key are one key balance, both "+1 crate key". Home's Quests pop-up keeps #1216's BackStep.
- `/api/me` adds `streak` (round trips still 5 or fewer), public profiles `bestStreak`, results `streak` (its days). Day counts reuse one set: 0.04 ms for a year of days.

## Tests
- `server/test/streak.test.ts` (12): weekly prizes; once; two rooms at once; forgiven miss; delete and rejoin; `/api/me`; 14 device-only days; room games paying 2 a game;
  a device morning and room evening; 7 days of device, party and raid-of-one games (a 7-day streak, no streak rows, 2 owed, then paid); the late write; `prizesFrom`. Core (8), xp lines.
- Changed checks (none guards a rule in eric.md):
  - `home-layout` "the day streak": + 375 × 667, 360 × 740 and 360 × 640 (every part inside the card, one box per state); the line "Play one full game:" → "Play a game today:".
  - "phone: home fits": pawn ≥ 48 on cards ≥ 200 px → also ≥ 30 on 90 to 199 px. "your tag sits above your pawn's head": short card ≤ 189 → ≤ 300 (computer ≤ 460).
  - `home-ranked` "test rank and level": parts neither page shows are skipped. `core/test/xp.test.ts`: `streak: { day }` → `{ days: [] }`, plus the waiting and paid-days lines.
- Local: typecheck; core, server, app units (6,212); `home-layout` on phone (18); `public-profile`, `home-ranked` on phone and desktop (58). The full run's
  install.spec:58 fails on main alone (3218f3cb), not this branch.
- Follow-ups (the review): S3 (paused rewards end streaks), S4 (bestStreak's cost: fixed here), S5 (an e2e through the real server), N1 to N7.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtKbug3P1NnJokMWTA
