# #1169's fix round: the review's three Musts (and the Shoulds that are cheap). Opus, xhigh (fair play; full lane). About 1.5 h

Branch `claude/anticheat-evasion` (PR #1169, head acb10a62; merge origin/main first). The review: `git fetch origin
review/anticheat-evasion:refs/remotes/origin/review/anticheat-evasion && git show origin/review/anticheat-evasion:review.md`; its probe
tests are in `probes/` on that branch (copy them in to reproduce). Read CLAUDE.md and `docs/areas/fairplay.md`.
- **M1** a linked case is a person's: out of the reviewer's list (in SQL), `decide` refuses a reviewer's decision on it (409), a line in
  `docs/fairplay-reviewer.md`.
- **M2** long-pooled players never push reviews and appeals off the list: the reviewer's list filtered in SQL before the limit; the
  person's page shows long-pooled players as their own block above the list (capped, with a link to the pool tab).
- **M3** (a) a link lives only while its target is pooled; (b) link once per pooling of the target, so the crowd's release holds.
  P2 and P3 become tests.
- Shoulds: do S1 (device recency and a shared-device cap; record the numbers in the decision note) and whatever else is a few lines
  each; say which you left and why.
Tests that fail without each fix. Update fairplay.md and the decision notes. Typecheck + server and anticheat tests. Push; update
`notes/pr-body.md` (a "Review fixes" section: what each finding became; checks changed old → new); three-line report. Don't open PRs or
wait on CI. Commits end only with `Claude-Session: <your session URL>`. American English.
