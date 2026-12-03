# Brief: #1192's delta review Shoulds (money audit fixes, round 3)

Model Opus, effort xhigh (money: full lane). Work on `claude/money-audit-fixes` (pull first). Push at each real step; don't open PRs or
wait on CI. The delta review said SHIP; these go into the same PR: `git show origin/review/money-audit-fixes-delta:review.md`, probes in
`probes/probe-delta.test.ts` and `probes/mutate.py` on that branch.
- **S1:** D1 (a base that changes nothing: first check with a kit assertion whether any power writes one; refuse it if none does, else keep
  the repetition count through it), D2 (count a 960 stretch's repetition, fifty moves and material as `gameEnd960` does), D3 (a base keeps
  the board's move number, or count the limit from plies played). D4: say plainly in `payments.md` and the solo-check decision notes what the
  check stops ("a record that isn't shaped like a game") and that any record that passes can be sent again; Classic's check is what it is
  until its rework.
- **S2:** `chargeback()`'s `opened` is required, in milliseconds, named in its comment; the PR 8 note says `dispute.created * 1000`.
- **S3:** a 50 v 50 played through the runner with a restart and one Classic game, each checked as `soloLog()` builds it (honest games must
  pass), and one case each for the fifty-move end, the too-little-material end and "a base never counts as a move".
- Nits 1-3 where they are a line or two.
Tests: typecheck, the touched unit tests, the delta probes as tests, `mutate.py` showing the three survivors now caught. Decision notes about
five lines. Append a "Delta review fixes" section to `notes/pr-body-money-audit.md` on claude/director-notes. Report in 5 lines.
