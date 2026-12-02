# Real games (#1155): the review's musts and shoulds. Opus, xhigh (fair play; full lane). About 1.5 h

Branch `claude/anticheat-real-games` (head cdaf6901; merge origin/main first). The review: `git fetch origin
review/anticheat-real-games:refs/remotes/origin/review/anticheat-real-games && git show origin/review/anticheat-real-games:review.md`.
Fix, each with a test that fails without it (the review's failing cases make good tests):
- **Must 1:** the lock doubles `second.review` too (`duelLockSettings`), its test and the `lockTimes` comment.
- **Must 2:** anchored games count toward the 2nd/3rd check's watch only, as the main check's `reviewable` holds them. Then re-read the
  real improvers anchored: extract 80 games, read the last 30 with `then`; **run it on GitHub Actions (batch.yml)**, never your box, and
  **from a throwaway branch** (not this PR's) so no shard file enters this branch's history. Report the numbers.
- **Should 1:** the review page shows `signals.second`, `rareFinds` and `timing` (`duelNumbers`, `DUEL_ABOUT` names the 2nd/3rd check),
  and the flag list sorts by the level's strongest reason, not the main evidence alone.
- **Should 2:** "never flags" is `null`, not 999 (as `disputeWatch` does), for hard finds and timing.
- **Should 3:** within range, the 2nd/3rd check reads the deep check's numbers when it has them (so the deep check, "Weigh now" and the
  deep-read release can lower it), as the main check does since #1127's S2.
- **Should 4:** say each evidence gap in `reports/anticheat-real.md` (the two-in-a-row path in the fitted tail; exposure for an active
  player per year at the fitted rate; the within-range clean sample ~175 and its 95% range; the sim's engine-prepared rows rising and
  why; Maia's level read at Lichess ratings vs our own pool's).
- **Should 5 (privacy), the director's call:** this PR will be **squash-merged** so the shard blob in its history never reaches main
  (write it in the decision note). Fix `judge.ts:615`'s advice: batches run from a throwaway branch, never committed to a PR branch.
- **Should 6:** the tests the review names (a review at `second.review`, none under `minGames`, the lock bar; the server's clocks and speed).
- Nits: the newest game's speed across a mixed window (fix if cheap); the 1st+2nd mix: write it down as a later item.
Update the PR body (`notes/pr-body.md`, a "Review fixes" section; checks changed old → new; the re-read numbers). Typecheck + anticheat,
core, server tests. Push at each real step; four-line report. Don't open a PR or wait on CI. Commits end only with
`Claude-Session: <your session URL>`. American English.
