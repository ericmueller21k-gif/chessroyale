# Brief: #1193's review findings (accounts audit fixes, round 2)

Model Opus, effort xhigh (sign-in and security: full lane). Work on `claude/accounts-audit-fixes` (pull first). Push at each real step;
don't open PRs or wait on CI. Never print a secret. The review: `git show origin/review/accounts-audit-fixes:review.md`, probes in
`probes/zz-review-audit-fixes.test.ts` (four failing): each becomes a real test that passes.
- **M1:** the wrong-code day cap lets a stranger lock any address out with 12 requests. Use the review's recommended fix: past
  `wrongPerDay` the address stays open but every code emailed to it is long (e.g. 10 characters from a 32-letter alphabet, 5 tries a
  code); the app's field takes it (paste works). A stranger's wrong codes never kill the owner's live code early (S2's part). The pages
  (accounts.md, the privacy page if it mentions it, settings.ts's comment) say exactly what's true.
- **M2:** `/admin/events` (events-api.ts) uses `adminSession`/`staleAdmin` like payments-admin.ts; add the review's table test (every admin
  route refuses a stale admin session) so the next admin page can't miss it.
- **Shoulds:** S1 (end the guest's session in the same batch as the email attach); the rest as the review says, where small; list any
  you defer in the PR body with why.
Tests: typecheck, the touched unit tests, the probes as tests, the touched e2e (sign-in). Decision notes about five lines. Append a
"Review fixes" section to `notes/pr-body-accounts-audit.md` on claude/director-notes. Report in 5 lines.
