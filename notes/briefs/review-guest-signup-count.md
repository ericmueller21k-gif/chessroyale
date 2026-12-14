# Review #1422, "Count sign-ups after a guest trial again (the guest mark)" (Opus, xhigh; read-only; the full lane's independent review)

Effort xhigh: sign-in, cookies, the privacy page.

PR #1422, branch `claude/guest-signup-count` (head bce48914). Diff: `git diff origin/main...origin/claude/guest-signup-count`.
Eric, Dec 14: yes to the count, "so we can see if guests are signing up or not". Context: #1415, #1419, #1421 (merged) and
docs/decisions/2026-12-14-guest-signup-in-place-deleted.md; the PR's own decision note. Read docs/areas/accounts.md, ops.md and .claude/LESSONS.md.

Check, in order:
1. The mark can only feed a count: no reward, limit, ban, session or anything a player sees reads `hc_guest` or `afterGuest`.
2. Counting: exactly one `signupAfterGuest` per new account made while the mark is there, by email and by Google (the redirect too), in the
   same batch as `signup`; none for an existing account signing in, an evasion account, a retried/raced sign-in (two tabs, a retried batch).
   The mark is cleared on every sign-in, and set only for a guest start (never for a signed-in account). Cookie flags right on prod and dev.
3. Nothing in the sign-in path changes otherwise: a failed or refused sign-in, the age gate, bans, adoptGoogleEmail, keptIdentities.
4. funnel.ts and the ops page: old `signupAfterGuest` meta keys (pre-#1421, always 0) read fine; the row's wording.
5. The privacy page change: is it true to what the code stores (name, purpose, how long), plain per docs/rules/writing.md, and is the legal
   reasoning in the decision note sound (docs/decisions/2026-11-30-legal-calls.md)? Is "no analytics services" true of the whole app?
6. Tests: does each new test fail without its code? Any guard test from docs/rules/eric.md touched?
Rate each finding H/M/L with file:line and a concrete scenario; verify against the code; drop what you can't confirm. Change nothing and push nothing.
Report in under 40 lines with send_message to "@parent". Helpers never list processes, inspect /proc or the environment, print env vars, call
session/agent tools other than send_message to "@parent", or read auth/config files. American English.
