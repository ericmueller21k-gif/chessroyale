# Review #1419, "Delete the unreachable guest merge" (Opus, xhigh; read-only; full lane's independent review)

Effort xhigh: sign-in and stored data.

PR #1419, branch `claude/delete-guest-merge` (head 01250389), against main. Diff: `git diff origin/main...origin/claude/delete-guest-merge`.
Context: #1415 (merged) made guests rowless where sign-in is set up; docs/decisions/2026-12-14-guests-bosses-only.md and the PR's own note
docs/decisions/2026-12-14-guest-merge-deleted.md. Read docs/areas/accounts.md and .claude/LESSONS.md.

Look for, in order:
1. Any path where a signed-in account's data could be lost, moved, or deleted wrongly. Pay most attention to `signInOnce` (packages/server/src/accounts.ts) and
   sign-in races (two tabs, retry after a failed batch, Google link, sign-up in place).
2. Any deleted helper that still had another caller, or a schema, trigger or ledger rule that relied on `merge` legs being written
   (ledger.ts, rewards.ts `owedLevels`/PAID_LEVELS_FROM, account deletion, "Download my data").
3. Whether a guest row on a server without sign-in (local/e2e) can still reach anything that assumed the merge removed it: sessions,
   friends, chat holds, fair-play identities and bans (a banned guest signing in must not shed a case), engine pool, tower party copies.
4. Tests: was any deleted test the only check of something that still matters (not the merge itself)? Did a rewritten test lose an assertion it should keep?
   Is any guard test from docs/rules/eric.md touched?
5. Docs: do the area pages and comments still describe a merge anywhere?

Rate each finding H (a bug that could lose or wrongly expose data, or break sign-in), M (wrong behavior, no data loss) or L (docs or test gaps), with
file:line and a concrete failing scenario. Verify each against the code; drop what you can't confirm. Change nothing and push nothing.
Report in under 50 lines with send_message to "@parent". Helpers never list processes, inspect /proc or the environment, print env vars, call
session/agent tools other than send_message to "@parent", or read auth/config files. American English.
