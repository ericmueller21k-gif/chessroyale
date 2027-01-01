Fair play: a review rests on a player's games.

**What changes**
- **The crowd's review** reads the average score of a player's newest 10 matches (4 counted moves or more each, counted over at least 5), at 3.5 or more, with 2 of them at the watch bar: `levels.reviewAverage`, `reviewOver`, `reviewCounted`, `reviewMatches`. Watch, the pool's level and the new-account rule are as they were.
- **A cheating report opens no case.** It gives the player a place in the deep check's queue with its reason, and only the games decide: their newest 5 matches and 1 v 1 games, the one reported, and those of the next 2 days. One place a player in 7 days. The reporter must be signed in, have shared a match and be no test account; 5 places a reporter in 7 days, and none while the last 30 days' came back clean (a game read since the report) for 3 players with no review among them. A report made during the match gets its place from the 15-minute schedule, once both results are in. 1 v 1: games past Maia's range; a report that gives no place no longer moves a waiting game up (#1995's two reads of the reports table are gone). Other reasons, chat reports, evasion and bans are unchanged.
- **The deep check** reads a match scoring 8 or more (`deep.fullScore`) as a review's: first, at any hour, every counted move, so the one-match pool bar is still read. Reports' places wait behind watch and the pool.
- **Open cases** that rest only on the earlier rules are let go by the 15-minute schedule (`letGoOld`), and their held results count again. What a person opened, decided or added to stays, and so does evasion's and 1 v 1's own review. No migration. An account pooled earlier through a link to a pooled one, on one match under the earlier bar, stays pooled.
- **The tests' database** refuses a `LIKE` or `GLOB` pattern over 50 bytes, as D1 does (`memory-db.ts`).
- A cheating report's line doesn't hold a Santa or Snowman prize.

**Simulated, the same players' matches** (30 a player): honest players sent to review 12.2 per 1,000 (12.4 without the two-match rule); engine users within 2 points of it. More: `notes/anticheat/reviews.md` on `claude/director-notes`.

**What a player sees:** nothing new. The case page's first line gives the average, and its Reports section says a cheating report opens nothing by itself. A new `reported` tab lists players reported for cheating with no case open.

**Changed checks (old → new)**
- `anticheat/fairplay.test.ts`: the levels at one match of 8 and two of 12 → the average, its bar, floor and window; one strong match: review → watch.
- `fairplay.test.ts`: four checks of reporters adding up to a review → `fairplay-reports.test.ts`; "every report opens a watch" → every report not about cheating; one engine match: review or ban level → watch; a reported match's picks kept 30 days: by its open case → with no case (the open-case half now uses another reason).
- `fairplay-admin.test.ts`: a cheating report on a cleared account: watch → stays cleared (another reason opens the watch); two reports at once: Cheating → Something else; the first line: the review bar → the watch bar.
- `engine-pool.test.ts`: a linked or ordinary new account's review level after one match → after two; a cheating report on a locked player: a note → no line.
- `squads-fairplay.test.ts`: review after one lobby → watch, then review after the next. `account-gone.test.ts`: the report that opens a case: Cheating → Something else.
- `fairplay-deep.test.ts`: two checks of a watch's cap use a score under `fullScore`; a flagged match and a quiet one: 24 searches → 20.
- `fairplay-duel-detection.test.ts`: a pooled player's wait says "the player is in the pool"; the press lists the newest first (was reported first); a reported game inside Maia's range ends its wait as any (was kept); reports looked up by index → a report's place, past and inside the range; #1995's two checks of a reported game: any report moves it up → only a place does.
- `delta-b2.test.ts`, `review-b2.test.ts` (two checks): the case one strong match opens: review → watch; the rest of each is unchanged.
- `ranked-audit.test.ts`: two strangers' cheating reports: a watch → no case. `test-accounts.test.ts`: test accounts' reports: no review → no place; two real accounts': a review → one place, no case.
- `recluse-online.test.ts`: its stand-in database answers the account read as it's written now; nothing it checks changed.
- `residents.test.ts`: a signed-in stranger's cheating report: watch → no case.

New: `fairplay-review.test.ts`, `fairplay-reports.test.ts`. None of the changed checks guards a rule in `docs/rules/eric.md`.

**Tests:** typecheck clean; server and anticheat 4,281 passed, app and core 6,378 passed (4 skipped). The report, match-end, deep check and clean-up queries also ran on wrangler's local D1.

**Lane:** full (`full-e2e`), an independent review follows. Docs: `docs/areas/fairplay.md`, the reviewer guide, the internal handbook, `docs/decisions/2026-12-31-fair-reviews.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRvsuuFqCZXYjFaLYq8
