# The outside audit (Dec 4): the auditor's master list and where each item is

The auditor ("neon") read main at af8da7c9: pass 1 (bundles 1-2) and pass 2 (pass2-* bundles on audit-code-only). Eric passed it on:
"not sure if the audit so far is helpful just passing it along tho, do nothing with it if nothing makes sense etc". Each item is a claim
until its helper confirms it against main. Briefs: notes/briefs/audit-pass1.md, -pass2a.md, -pass2b.md, -pass2c.md, -pass2d.md. Order:
pass 1 + 2a (helper session_01JuCWRvVU3aqChe7EgqxX1N), then 2b (money), 2c (ranked/events), 2d (Squads/fair play), one Opus xhigh helper
at a time, full lane. The auditor offers a delta re-review of the fix diff (git diff af8da7c9..HEAD) once the Critical and High items land.

| # | Sev | Brief | Issue (the auditor's words, shortened) |
|---|---|---|---|
| 1 | Critical | 1 #1 | Tower party floors and Hidden Boss phase 1: no move checks, no anticheat, yet crates, unlocks and tokens |
| 2 | Critical | 2a #1 | /api/admin/residents/deep missing from the allowlist (404): no 1 v 1 deep checks or auto-release |
| 3 | Critical | 2d a1 | Squads lobby alarm and storage-write spin (50/s) on fair/server/referee jobs; hang if evicted mid server ask |
| 4 | High | 1 #2 | The global 1,000/day audit budget runs out, benching honest judges and unvouching lobbies |
| 5 | High | 1 #3 | engine/server.mjs cold-start listener race; timed-out requests not dropped |
| 6 | High | 1 #4 | Email-first accounts split on Google sign-in; guest-merge and attach races |
| 7 | High | 1 #5 | admin.ts openCases N+1 (4 per case) breaks /admin/fairplay past about 250 cases |
| 8 | High | 2a #2 | withSecrets caches failed reads for 5 min; sign-in gates fail open |
| 9 | High | 2a #3 | team and avgScore unchecked on POST /api/results (256 KB rows) |
| 10 | High | 2b #1 | Retried Stripe webhook after account deletion returns "gone" (PR 8 would refund twice) |
| 11 | High | 2b #2 | Support's Refund in full leaves out an unsent pending partial refund |
| 12 | High | 2b #3 | findOrder scans and hashes every paid purchase |
| 13 | High | 2c a1 | Matchmaker cancel vs ask race charges a dodge |
| 14 | High | 2c a2 | DuelGame.eventEnd ends a late cup game without saving or recording it |
| 15 | High | 2c b1 | Hidden Boss room stuck "starting" forever if making the fight throws |
| 16 | High | 2d a2 | Party token vs account mismatch: seat hijack (tower), takeover (boss, squads) |
| 17 | High | 2d b1 | eventDeepCheck skips a cup game that settles after the first cron tick |
| 18 | High | 2d b2 | closePool restores ladder NULL without games/W/L/D; wipes paid Rank Protection |
| 19 | Medium | 1 #6 | results(played_at) index; unbounded results reads on /api/me; uncached counts on profiles |
| 20 | Medium | 1 #7 | hunchess/eval.ts Int32Array(16) pawn buffer |
| 21 | Medium | 1 #8 | duelClocks off on plies 0-1 and no clamp |
| 22 | Medium | 1 #9, 2c a4 | fetch() reads this.record after awaits (Lobby, DuelGame); DuelGame.persist leaves recording stuck |
| 23 | Medium | 2a #4 | Cookieless /api/me guest flood; RateLimiter.prune O(N) past 100k keys |
| 24 | Medium | 2a #5 | /api/squads/party/:code has no kind check |
| 25 | Medium | 2a #6 | Uncapped body reads before auth (engine/score) and before the size check (1v1/judge) |
| 26 | Medium | 2b #4 | Daily ledgerCheck and coinsDay full scans of the ledger |
| 27 | Medium | 2b #5 | Abandoned pending checkouts count against a 16-17's monthly cap |
| 28 | Medium | 2b #6 | /api/locker/grant uses the 365-day admin flag, not adminSession() |
| 29 | Medium | 2c a3 | recordDuel reads the pair counts outside the CAS loop |
| 30 | Medium | 2c b2 | towerDeletes full scan on every account delete and guest purge |
| 31 | Medium | 2c b3 | rework/undoDisqualify keep a stale asked_at |
| 32 | Medium | 2c b4 | Mid-event disqualify leaves the open board running |
| 33 | Medium | 2d a3 | Boss Battle parties skip PAUSE_RAID and PAUSE_BOSS_* |
| 34 | Medium | 2d b3 | residentDeep / lateNumbers overwrite residentHuman's prices |
| 35 | Low | 2c b5 | Admin floor jump writes the admin's tower_best (#1242 decided jumps show as a best: check the new path) |
| 36 | Low | 2d a4 | lateTop changes a match without touch() |
