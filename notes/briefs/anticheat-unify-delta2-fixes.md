# AntiCheat (#1139): the delta 2 review's P1, m1, n1. Opus, xhigh (fair play; full lane). About 45 minutes

Branch `claude/anticheat-unify` (head f33bb5d5; merge origin/main first). The review: `git fetch origin
review/anticheat-unify-delta2:refs/remotes/origin/review/anticheat-unify-delta2 && git show origin/review/anticheat-unify-delta2:review.md`.
Fix, each with the review's probe as a test that fails without the fix:
- **P1 (major):** queue every crowd match of a pooled player for the deep check (`|| c?.status === "pool"` in `recordFairPlay`'s queue
  condition), as the sim and the deep check's comment assume; otherwise honest pooled players are never released.
- **m1:** in `crowdPoolAct`, wait until every row of the first 20 pool matches is deep-checked, run the lock over them as the sim did
  (`playerLevel` over the first m of them, for each m), then `looksHuman`.
- **n1:** the pool tab's "Pooled by" for a crowd row past its one look or pooled again says it's a person's to release.
- Write down (area page, open items, one line each): a case in review pools with no mode, so the one look applies only to crowd poolings
  that skip a review; residents sit at 600-2,200, so a pooled player far above waits while the range widens: give residents a spread that
  reaches pooled ratings before launch.
Typecheck + anticheat and the touched server tests. Push; add a "Delta 2" section to the PR body (`notes/pr-body.md`; checks changed
old → new) and push; four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
