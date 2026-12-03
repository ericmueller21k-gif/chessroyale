# Brief: #1194's review findings (online audit fixes, round 2)

Model Opus, effort xhigh (judges, fair play, online sync: full lane). Work on `claude/online-audit-fixes` (pull first; merge main in,
it merges cleanly). Push at each real step; don't open PRs or wait on CI. The review: `git show origin/review/online-audit-fixes:review.md`,
probes in `probes/` (probe-lone-refused: two failing tests): each becomes a real test that passes.
- **M1:** when the engine server can't take a lone check (no server, ENGINE_OFF, the day's budget spent, failing or timing out), an
  honest answer a second late must not unvouch the match: the late partner gets the full judges' window to match (as on main), and only
  a lone answer that is never matched counts as one device's word (that round), never the whole match losing its fair-play evidence.
  The budget: audits and lone checks must not starve when solo spends the day's searches (a separate share, or audits first; record
  the call and the math, and say what ENGINE_DAILY_SEARCHES Eric should set, with its cost, if the default is too low).
- **Shoulds:** S1 (colluders lying under soloBlame on their own pick: close it or state precisely what remains and keep crowd unranked),
  S2/N1 (the three mutations no test catches: add the tests), S3 (remember a failed search so a hung engine container costs one wait,
  not every audited round; fail closed, not open, when the audit row is spent). Defer only with a stated reason in the PR body.
Tests: typecheck, server/core unit tests, probes as tests, the touched e2e. Decision notes about five lines. Append a "Review fixes"
section to `notes/pr-body-online-audit.md` on claude/director-notes. Report in 5 lines.
