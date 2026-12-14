# Delta review of #1419 (Opus, high; read-only; the full lane's delta re-review)

Effort high: a small diff (docs, comments and one test) on a sign-in PR.

PR #1419 (branch claude/delete-guest-merge). The first review found no H or M and 3 L. Its fixes are one commit, 56e693ea:
`git show 56e693ea` (after `git fetch origin claude/delete-guest-merge`). The findings:
- L1: stale "merge" wording in docs/areas/ranked.md, shop.md and in comments in ledger.ts, purchases.ts and rewards.ts.
- L2: a guest never signs up in place since #1415 (api.ts `joining` is only a signed-in account). accounts.md and the decision note said otherwise.
- L3: no test kept the property that keptIdentities runs on every Google sign-in, so a retry after a failed batch still keeps the id. The new test is in
  packages/server/test/sign-in-races.test.ts.
Check: each fix is right and complete (grep the docs/ and packages/server/src comments for other present-tense guest-merge wording), the
new test really fails if `if (kind === "google") return keptIdentities(...)` in accounts.ts becomes `if (link) ...` (run it both ways,
restore the file after), and nothing new is wrong. Rate H/M/L with file:line. Change nothing and push nothing; report in under 25 lines
with send_message to "@parent". Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools
other than send_message to "@parent", or read auth/config files. American English.
