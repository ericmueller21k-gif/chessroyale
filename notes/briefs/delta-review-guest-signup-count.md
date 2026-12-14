# Delta re-review of #1422's fix round (Opus, xhigh; read-only; the full lane's delta re-review)

PR #1422, branch `claude/guest-signup-count` (head 078058df). The first review was of bce48914; the fix round's diff:
`git diff bce48914 078058df -- . ':(exclude)packages/server/test/fairplay-bosses.test.ts'` (the merges of main bring #1423-#1425; ignore their
files). The first review's findings: M1 privacy (ePrivacy Art. 5(3) / PECR reg. 6: a counting cookie isn't strictly necessary) → the mark is
never set or read in the EU, EEA, UK or Switzerland, nor with an unknown country; L1 an evasion test; L2 funnel comment; L3 the privacy
page's wording. Read the PR body (`gh` is not yours: `git show origin/claude/director-notes:notes/pr-body-guest-signup-count.md`).

Check, in order:
1. M1: is `GUEST.markNotIn` complete (every EU member, their outermost regions and special territories Cloudflare reports separately, the EEA,
   the UK and its Crown Dependencies and Gibraltar, Switzerland)? Unknown, "XX", "T1" refused? Set and read both gated; clearing everywhere?
   Does `countryOf` read the same country as the rest of the code, and can a request lack it in production?
2. Is the privacy page now true and plain (docs/rules/writing.md)? Does the decision note's reasoning hold?
3. Do L1-L3 do what they say; does each new test fail without its code? Anything the fixes broke in the sign-in path?
Rate each finding H/M/L with file:line and a concrete scenario; verify against the code; drop what you can't confirm. No fix/re-review loop:
say plainly whether it can merge. Change nothing and push nothing. Report in under 30 lines with send_message to "@parent". Helpers never
list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to "@parent", or read
auth/config files. American English.
