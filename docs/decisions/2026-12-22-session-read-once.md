# The session read once a request (Dec 22, 2026)

**Why:** `SELECT sessions` was D1's biggest read, about 12 a signed-in arrival ([the split](../../reports/load/local-500-sessions.md)).

- **One read where there were two.** When the ban gate reads the session, it brings the account too, and that request's route uses it (`accounts.ts` `userOfRequest`). It is kept by the Request, used once, and never after a session ended on this instance. Nothing is kept across calls, so a sign-out, a ban or a closed account counts as soon as before.
- **A sign-in that waits says so.** "Servers are busy. You're in line…" shows in the sign-in box, in the last line's place or the age question's. Nothing moves.
- **A wait that runs out** is a failed sign-in. The account shown before goes, since this browser is no longer signed in to it.
