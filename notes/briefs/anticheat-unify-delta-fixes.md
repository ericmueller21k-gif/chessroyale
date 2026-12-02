# AntiCheat (#1139): the delta review's D1-D6. Opus, xhigh (fair play, full lane). About 1.5 h

Branch `claude/anticheat-unify` (head 0e6cf834; merge origin/main first). The delta review: `git fetch origin review/anticheat-unify-delta
&& git show FETCH_HEAD:review.md`. Read CLAUDE.md and `docs/areas/fairplay.md`. Fix all six, each with a test that fails without it:
- **D1:** the 1 v 1 release reads every pool game since `since` (no 30-day cut in `poolAct`'s read; `windowDays: Infinity` in the clean
  read); the lock keeps its 30 days. Test: 10 clean solid pool games 4 days apart release.
- **D2:** rerun `FAIRPLAY_RELEASE` **on GitHub Actions (batch.yml, see docs/areas/ops.md "Batch jobs on GitHub Actions"), never your
  box**, with the server's rule (a look after each match from the 10th to about the 60th, the lock as `crowdPoolAct` has it, first release
  counted). If any engine kind gets out at more than the review's bar, look once per pooling (as the sim measured) and say so; report
  both numbers. Fix the stale comment at `anticheat/src/fairplay.ts:480`.
- **D3, the director's call: no wait.** A resident in range takes a pooled ticket as it would anyone's; pooled players still meet each
  other when both are in line. Remove the 2-8 s setting and the ticket-id hash draw (`queue.ts:77`); a test that a pooled ticket pairs
  with a resident at once. Reason for the decision note: any wait is slower than ranked's 0 s median, and a hash of the ticket id is
  public (the repo is public): both are tells.
- **D4:** the locked check before `fair_at` in `acceptJudging`, so a locked player's device is never told `settled: true` early.
- **D5:** one check in `engine-pool.test.ts` that a case in review is pooled with no mode (a person's), for both callers.
- **D6:** the pool tab and its JSON show each row's mode.
Update `docs/areas/fairplay.md`, the decision note(s) (five lines each), the PR body (`notes/pr-body.md`: add a "Delta review" section,
the checks changed old → new). Push at each real step. Typecheck + the touched packages' tests; no other sims. End with a four-line report
(include the D2 numbers). Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`. American English.
