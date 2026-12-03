Title: The Weekly Cup: a free Saturday tournament with coin prizes and a secret chest (Events on home)

**Lane: full** (D1 tables, a new Durable Object, coin prizes and a chest in the ledger, fair play's prize hold). Label `full-e2e`.
How it works: `docs/areas/events.md`; Eric's approved design: `docs/ideas/weekly-tournament.md`; calls: `docs/decisions/2026-12-03-weekly-cup-build.md`.

**For players**
- Home's bottom row: Boss Battle, Auto chess and **Events**, a third wide each, the row's height unchanged. The cards lose their
  second lines ("Any boss, up to 3", "Build an army"). Events' chip counts down to the Cup, or says LIVE.
- **The Weekly Cup pop-up** (the quests overlay's look): the countdown to the millisecond, 24,000 coins as a pile of gold plus the
  secret chest, Sign up and View all payouts (in the same space). It opens by itself once per event's week for a signed-in account.
- **The event's page** (`/events/<id>`, and Events in a computer's side menu): Register / Check in / I'm back / Withdraw, prizes, the
  rules, who's in, live standings, every game with Watch, the podium; Past winners. US and Canada only (elsewhere greyed with the line).
- **Saturdays 2:00 PM New York time**: 7 rounds of Blitz 3+2, Swiss, never rated. You're pulled into each game ("Weekly Cup ·
  Round 1 · Board 5"); no abort; a missed first move loses; draws offered from move 30; Back to the event after.
- **Prizes** 24,000 / 12,000 / 6,000 / 4,000 / 3,000 / 2,000 / 1,500 / 1,000 coins, one paid place per 4 checked in, paid after fair
  play reads the winners' games (1st always seen by a person). 1st also wins one random ride they don't own, once per account ever.
- A computer's live window shows board 1 while the Cup runs. The Handbook has a Weekly Cup section; the privacy page says what is
  kept and that standings are public.

**Server and data:** `events`, `event_entries`, `event_games`, `event_payouts`, `event_chests`, `event_log`; `ranked_1v1_games.event`
(rank readers skip it). `EventRoom` (binding `EVENTS`, migration `v8`); the cron makes the weeks, wakes the clock and moves payouts on.
Kill switch `PAUSE_EVENTS`. Admin: `/admin/events`.

**Changed checks (old → new)** (none guards a rule in `docs/rules/eric.md`; the home guard, home-ranked:375, passes unchanged):
- `e2e/home-layout.spec.ts` (Other modes): 2 cards with second lines, half width → 3 cards, names only, a third wide each.
- `e2e/home-ranked.spec.ts:257`: "Auto chessBuild an army" → "Auto chess"; the pair's widths → the three cards'.
- `e2e/home-ranked.spec.ts:447`: picture left of the words → picture above the name, centered; 2 cards → 3 (heights unchanged).
- `e2e/boss-select.spec.ts:818`: "Boss BattleAny boss, up to 3" → "Boss Battle".
- `account-data.test.ts` pinned columns (+ the event tables); `handbook.test.ts` order (+ weekly-cup); `payments-admin.test.ts` tab bar (+ Events).
- `e2e/helpers.ts`: every test's browser keeps the Cup out of its way (`hunchess.events.quiet`: no pop-up, no Cup in the live window).

**Tests:** new `e2e/events.spec.ts` (a small Cup end to end on the real server; the row; the pop-up by itself), core
`weekly-cup.test.ts`, server `events.test.ts` and `events-do.test.ts`, app `events.test.ts`. Locally: typecheck clean; `npm test`
all pass; events, home-layout, home-ranked, boss-select and live-window specs pass on phone and computer (events twice over
with both at once on one server).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRufJr2XEZRr88CkJxb
