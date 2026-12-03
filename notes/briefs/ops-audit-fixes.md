# Ops audit fixes (Fable round 2, Dec 3): review/fable-ops

Effort xhigh (stored data, the server, the engine server). Full lane for PR 1 (stored data). One helper per PR, in this order; each PR
reads the review (`git show origin/review/fable-ops:review.md`) and its probes (`probes/`, `probes/results.txt`), and re-measures its
own numbers with the probes before and after. Branches `claude/ops-fixes-<n>` from main.

1. **What a match's end writes** (the review's one change first; issues 1, 2): judged picks out of D1 (R2, keyed by match, with the same
   3/30-day keep, or kept only for flagged matches: pick the simpler that fair play's review page and appeals still read, and say
   which); each player's result one D1 batch, not 33 round trips; `accounts.ts:489` stops reading a slow D1 as "no schema". Measure
   statements and bytes per result before and after. Full lane (stored data): migrations if any, `full-e2e`.
2. **The engine server** (issue 3): a cap on the queue and a search dropped when its caller gave up; the Hidden Boss's moves never wait
   behind re-checks (their own instance or a priority); the daily budget resets at `XP.dayStartUtcHour` (08:00 UTC), not 00:00 UTC;
   ops.md says what `max_instances` really gives.
3. **The live hub and presence** (issues 4, 9): `firstSighting` once a visit; `counts()` reads a kept counter, never a scan of
   `results`; `last_seen` written at most every N minutes (settings); the town's 5,001st sees a full town, never silently nothing.
4. **Guests and scans** (issues 5, 6): no account made for a cookieless `/api/me` until the first action that needs one (or an edge
   rate limit on guest creation: the simpler); the guest purge keeps up (by count, not a fixed 100 a run); profile counts cached;
   `/api/me` reads a bounded number of results.
5. **Seeing it break** (issues 7, 8; text and small code): D1's size, the engine's queue, the guest backlog and the cron's last run on
   the health view, each with an alert; `RUNBOOK.md` (what to do for each alert, the restore steps, what a restore brings back and how
   to redo deletions and refunds); ops.md and the privacy page say what's true (issue list "Promised, not done").
Then: a staging load test of today's game (signed-in, ranked 1 v 1, the town, results with rewards) at 1,000 and 5,000, through
batch.yml runners (ROADMAP's staging), once 1 to 4 are merged.

## For Eric (only he can)
- Cloudflare's own notifications (D1, Worker errors, billing) on his account, and an outside uptime check (a free tier is enough).
- Is `ALERT_WEBHOOK` set on production? Without it the pager is silent.
- D1's 10 GB cap: fine after PR 1 for a long while at 1,000 players (to be measured); results retention past that is a later call.

Push at each step; `notes/pr-body-ops-fixes-<n>.md` on claude/director-notes; report in 5 lines. Commits end only with a
`Claude-Session:` line (no Co-Authored-By).
