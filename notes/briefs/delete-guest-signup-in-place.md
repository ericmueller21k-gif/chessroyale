# Delete the guest "sign up in place" branch (Opus, xhigh; full lane: sign-in)

Effort xhigh: sign-in, where a bug could lock a player out or lose an account.

Since #1415 the API passes only a signed-in account to a sign-in (`joining` in packages/server/src/api.ts), and #1419 (merged d772d7ff)
deleted the guest merge. Both reviews of #1419 found that the guest part of `signInOnce`'s `if (current && !current[col])` branch is unreachable too
(packages/server/src/accounts.ts: `const guest = ...`, its `DELETE FROM sessions`, and its funnel counts). A guest's new email or Google id
makes a new account, and the new-account path already counts "signup". So `signupAfterGuest` (funnel.ts, the "Sign-ups after playing as a
guest" row on /admin/ops) is always 0 now.

Do:
1. Read docs/areas/accounts.md, docs/areas/ops.md (the funnel), docs/decisions/2026-12-14-guest-merge-deleted.md and .claude/LESSONS.md;
   `node scripts/impact.mjs packages/server/src/accounts.ts packages/server/src/funnel.ts`.
2. In signInOnce, keep the branch for a signed-in account adding its first email or Google id (that is reachable and stays exactly as it is:
   the `UPDATE ... IS NULL` with `stillSo`, adoptGoogleEmail and keptIdentities). Delete only the guest parts and the "unreachable" comment.
   Fix keptIdentities' doc comment, which says "a pooled guest signing up in place".
3. Remove `signupAfterGuest` from funnel.ts (the kind, the zero, the ops row) and its tests. Old rows in the funnel table can stay
   (check how funnel.ts reads them: an unknown kind must not break the page). If the table needs no migration, add none.
4. Tests: change only what tested the deleted parts; list each in the PR body (old → new). **Don't touch a guard test named in docs/rules/eric.md**.
   Make sure a test still covers a signed-in account adding a Google id (and an email), with two tabs.
5. Update the area pages (accounts.md, ops.md) and add a decision note of about five lines.
6. `npm run typecheck`; the server unit tests; `node scripts/impact.mjs --diff`.

Branch `claude/delete-guest-signup-in-place` from origin/main. Push work in progress; no force-push, no rebase, no empty commits. Don't open the
PR: put the body (under 30 lines: what changed, player-visible changes (none), changed checks old → new) in your report with send_message to
"@parent". Commit messages end with the Claude-Session line only. American English. Helpers never list processes, inspect /proc or the
environment, print env vars, call session/agent tools other than send_message to "@parent", or read auth/config files.
