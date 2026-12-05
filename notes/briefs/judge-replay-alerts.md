# Brief: judge replays, alerts and the 60-point line (light lane, after #1249), Dec 5

From notes/review-judge-verify-after.md (#1249's review). Opus, effort medium (alerts and a number; docs). One PR:
1. `JUDGES.soloBlame` 50 -> 60 (settings.ts), the review's section "The 50-point line": 1 honest phone in 300 came out 50.3 off native
   17.1; measure on 2,000+ jobs once there's traffic, then set it. Decision note about 5 lines.
2. V1: the morning digest (packages/server/src/alerts.ts ~379) gains "Judges' replays: N waiting, the oldest X h, M dropped unreplayed
   in 24 h"; a page when any check expires unreplayed or the oldest waits past about 12 h; ops.md: `PAUSE_RESIDENTS` pauses the replays
   too, so checks expire after a day. Reuse the digest's and pages' existing paths.
3. V4 and V5 if each is a line or two (see the review).
Unit tests for the digest line and the page. Push, PR body to notes/pr-body-judge-replay-alerts.md, report.
Queued after it (full lane, one job): design section 8 calls 2 and 3 (disputes with no verdict on a spent pool, owed audits unmade at
the match's end after a rest: replay both). Call 4 (host size) reads V1's numbers.
