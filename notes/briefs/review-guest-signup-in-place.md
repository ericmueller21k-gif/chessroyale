# Review #1421, "Delete the unreachable guest sign-up in place" (Opus, xhigh; read-only; the full lane's independent review)

Effort xhigh: sign-in.

PR #1421, branch `claude/delete-guest-signup-in-place` (head 93100a9d), one commit on main. Diff: `git diff origin/main...origin/claude/delete-guest-signup-in-place`.
Context: #1415 and #1419 (merged). docs/decisions/2026-12-14-guest-merge-deleted.md and the PR's note
docs/decisions/2026-12-14-guest-signup-in-place-deleted.md. Read docs/areas/accounts.md and .claude/LESSONS.md.

Check, in order:
1. Is the deleted guest code truly unreachable on every server, with and without sign-in set up? Trace every caller of signInWithIdentity /
   signInIfAnswered / signInTo (api.ts `joining`, fairplay evasionAccount, admin tools, scripts).
2. Is a signed-in account adding its first email or Google id unchanged: the guard, two tabs, adoptGoogleEmail, keptIdentities for a banned or
   pooled account? Is any session handling lost that a signed-in account relied on?
3. funnel.ts: old `signupAfterGuest` meta keys can't break the ops page or any reader, and sign-ups are still counted once per new account.
4. Tests: was a deleted assertion the only check of something still reachable? Do the fixture changes (account-data, refunds) still test what
   they meant to? Is any guard test from docs/rules/eric.md touched?
5. Do the docs and comments match the code?
Rate each finding H/M/L with file:line and a concrete scenario; verify against the code; drop what you can't confirm. Change nothing and push nothing.
Report in under 40 lines with send_message to "@parent". Helpers never list processes, inspect /proc or the environment, print env vars, call
session/agent tools other than send_message to "@parent", or read auth/config files. American English.
