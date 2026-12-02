# Closed accounts (#1154): the review's S1, S2 and nits. Opus, xhigh (stored data, privacy; full lane). About 40 minutes

Branch `claude/payments-closed` (head 26dbf388, main merged; merge origin/main again first). The review: `git fetch origin
review/payments-closed:refs/remotes/origin/review/payments-closed && git show origin/review/payments-closed:review.md`. Fix, each with a
test that fails without it:
- **S1:** `GET /api/tower`'s party view answers a closed mate's name (tower.ts namesOf, viewOf): treat a closed mate as a deleted one.
  Sweep once more for any other read of another player's name or profile that skips the closed filter (say what you checked).
- **S2:** the schedule always takes the oldest 5 due, so 5 erases that keep failing block all later ones: skip past failures (e.g. a
  failed erase leaves a mark that orders it last, or the run moves past it), and a failure is logged/alerted, never silent.
- The nits: do the ones that are cheap and right; say which you skipped and why.
Typecheck + the touched tests. Push; add a "Review fixes" section to `notes/pr-body.md` (checks changed old → new), push; four-line report.
Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`. American English.
