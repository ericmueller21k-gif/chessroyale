# A 1,000-player load test on staging (Opus, high; ops)

Read `notes/briefs/tonight-common.md` first. Branch `claude/load-test-dec` from `origin/main`. About 90 minutes.

Eric (Dec 17): simulate 1,000 players only (5,000 later), and keep the cost small. The last staging runs were Oct 8
(`reports/load/staging-1000.md`, `staging-5000.md`); much has changed since. Follow `DEPLOY.md` "Load testing" and `docs/areas/ops.md`:
- **The one exception to "never touch Eric's Cloudflare account":** `scripts/load/staging.sh up`, one `run 1000` (the same shape as
  October's: 60 s ramp, 300 s sessions, crowd), and `scripts/load/staging.sh down` **right after, even if the run fails** (check the
  staging Worker and database are gone). The token is already in the environment; never print it. **Never load-test production.**
  One run only; a second run needs the director's OK. If `up` fails for lack of rights, stop and report: don't work around it.
- If the generator needs updating to today's protocol (new home screen calls, the queue), fix the generator first and say what changed.
- Write `reports/load/staging-1000-dec.md`: the numbers, side by side with October's, what got slower or faster, the first thing that
  would break at 5,000, and a cost estimate of the run (Workers requests, Durable Object requests and duration, D1 rows) from the
  dashboard-free numbers you have.
- **No fixes in this branch.** Each problem you find goes in the report as a proposed item with its size; Eric picks.
The review packet's "Where to look hardest" is the generator changes (if any) and how the numbers were read.
