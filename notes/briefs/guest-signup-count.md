# Count sign-ups that came after a guest trial (Dec 14)

Eric, Dec 14, asked if he wants the "signed up after playing as a guest" count back: "the guest thing I guess yea so we can see if guests
are signing up or not". (Dec 3 ask: "capture how many click through go that route first before signing up".) #1421 removed the old
`signupAfterGuest` row because it could never count since #1415: a guest has no users row, so the server can't tell. Agent: none
(accounts), Opus, effort xhigh. **Full lane** (touches sign-in): `full-e2e` label, an independent review, a delta re-review after fixes.

**The design (simplest; fewest ways to break):** when a guest trial starts, the app sets a first-party cookie (e.g. `hc_guest=1`,
SameSite=Lax, about 30 days). At the new-account INSERT in `signInOnce` (the one place `funnelStmt("signup")` counts, email and Google
alike, so the Google redirect needs nothing extra), the server also counts `signupAfterGuest` when that cookie is present, in the same
batch. The server clears the cookie on that response. It is an unverified client mark: it only feeds a count, never a reward, a
limit or anything a player sees, and the code comment says so. If you find a simpler way, or that a cookie can't reach that code, say so
and pick the next simplest.
- `funnel.ts`: `signupAfterGuest` back in `FUNNEL_KINDS`, zero and the ops page row ("Sign-ups after a guest trial"); old keys in `meta`
  are fine to read (they were 0). Tests: funnel.test.ts (counted with the cookie, not without, cleared after), one sign-in-races case for
  each of email and Google. docs/areas/ops.md and accounts.md (a line each), a short decision note (≤10 lines).
- Nothing a player sees changes; no D1 migration (meta keys).
Read CLAUDE.md, notes/briefs/rules-common.md, docs/areas/accounts.md, ops.md and docs/decisions/2026-12-14-guest-signup-in-place-deleted.md.
Run `node scripts/impact.mjs` first. Branch `claude/guest-signup-count`. Don't open a PR: send the PR title and full body
(≤40 lines) in your report. Report in 5 lines
with send_message to "@parent". Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By.
