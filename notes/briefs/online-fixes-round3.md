# Brief: #1194's delta review (online audit fixes, round 3)

Model Opus, effort xhigh (judges, fair play: full lane). Work on `claude/online-audit-fixes` (pull first; main is merged in already).
Push at each real step; don't open PRs or wait on CI. The review: `git show origin/review/online-audit-fixes-delta:review.md`, probes in
`probes/probe-delta.test.ts` there: each becomes a real test that passes.
- **M1:** in `useAlone`, when audits are due and the job wanted two or more answers, fail closed as an unmade audit does (the review's
  one line), so withholding can't bypass it.
- **S1 (the director's call: the review's first option):** scope "unaudited" to the accounts whose job went unchecked (a missed audit's
  pair, M1's lone answerer), not the whole match: they pay as a solo game and aren't ranked, everyone else's result stands. An honest
  blip then costs two players, not 100, and draining the day's checks gains colluders nothing. `lobbyXpGame`'s cap, `writeResult`'s rank
  check and the results flag become per player; the results screen says it only to those players, in plain words (docs/rules/writing.md).
  A dispute during a rest with no third device still asks the server for a verdict. If per-player scoping turns out much bigger than it
  looks, stop and say why in the PR body, then do the review's smaller alternative instead.
- **S2:** count audits per account (each account's second agreed job in a match, with any partner, is always audited); measure the
  extra audits in big lobbies with one sim run and record it. If the cost is too high, say so and keep the pair rule.
- **S3:** the tests for the nine surviving mutations the review lists. **N2:** a D1 error while counting is a failure (a rest), not a
  refusal. **N1:** the comment. N3 and the rest where they're a line or two.
Tests: typecheck, server/core unit tests, the probes as tests, the touched e2e. Decision notes about five lines. Append a "Delta review
fixes" section to `notes/pr-body-online-audit.md` on claude/director-notes. Report in 5 lines.
