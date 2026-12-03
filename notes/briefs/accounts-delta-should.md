# Brief: #1193's delta review Should (accounts, round 3)

Model Opus, effort high (a sign-in screen plus one API answer; small). Work on `claude/accounts-audit-fixes` (pull first, then
`git merge origin/main`: main now has #1197's fix for crowd-play.spec.ts:328, which this PR's e2e failed on). Push at each real step; don't
open PRs or wait on CI. The review: `git show origin/review/accounts-audit-fixes-delta:review.md` (S1, N1, N2; probes D3 and D5).
- **S1:** the owner's open code field takes either form: it switches to long when what's typed or pasted has a letter, or more than 6
  characters without the dash and spaces, and Sign in enables at 6 digits or `SIGN_IN.longLength` characters. The verify's refusal carries
  `long: true` when the row's live code is long. Add "Send a new code" beside "Use a different email", shown greyed during the resend gap
  (Eric's "nothing hidden" rule), so the lines that point to a send button are true. Follow docs/rules/writing.md for any line.
- **N1:** the test for the `user.id === current.id` term (the review's D5) in `accounts-audit.test.ts`. **N2:** the note and accounts.md state
  the real bound on long-code guesses; count refused long-code checks so ops can see an attack.
Tests: typecheck, the touched unit tests, the sign-in e2e (one focused check for the long-code paste in an existing spec). One still for
Eric of the code view (phone). Append a "Delta review fixes" section to `notes/pr-body-accounts-audit.md` on claude/director-notes. Report
in 5 lines.
