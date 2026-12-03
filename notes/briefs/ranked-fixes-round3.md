# Brief: #1195's delta review (ranked audit fixes, round 3)

Model Opus, effort xhigh (ranks, fair play: full lane). Work on `claude/ranked-audit-fixes` (pull first). Push at each real step; don't
open PRs or wait on CI. The review: `git show origin/review/ranked-audit-fixes-delta:review.md`, probes in `probes/` there.
- **M1 (the director's call, Dec 3, consistent with round 2's: residents are treated like any player, and the queue says we run them):**
  the review's option 1. Remove the resident arm from `LEFT_OUT`, so residents are on the ladder and count toward the top tiers' places,
  as the residents design had it. The Handbook and terms line says the practice players we run also appear on the ladder (writing.md).
  Invert `residents.test.ts`'s check, fix `ladder.ts:19`, `ranked.md` and the decision note (say what it costs: a program can hold a place,
  and at launch strong residents may fill the board's top). The ladder-tell probe becomes a test showing residents listed.
- **M2:** cap the net (sum losses too), as the review says; the server probe becomes a test; the Handbook line counts what you lose to them.
- **S1:** record finding 3 as "bounded at 80 RP a day" in the decision note and PR body, not closed. The other Shoulds and nits as the
  review says, where small; defer only with a stated reason in the PR body.
Tests: typecheck, server/core unit tests, the probes as tests, the touched e2e. Decision notes about five lines. Append a "Delta review
fixes" section to `notes/pr-body-ranked-audit.md` on claude/director-notes. Report in 5 lines.
