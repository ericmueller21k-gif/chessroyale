# Read the session less (Dec 22, from arrival-load; full lane: sign-in and fair play)

**Why.** `SELECT sessions` is now D1's biggest read: 5,678 for 478 signed-in players in 65 s locally (`reports/load/local-500-arrival.md`), about 12 each.

**Who reads it**
- `userFromToken` (accounts.ts): every signed-in call, nothing kept. It joins `users` and refuses a closed account.
- The ban gate (`ban-gate.ts`, `SELECT s.user_id … LEFT JOIN fairplay_cases`): runs first on every `/api/*` call, its answer kept `FAIRPLAY.banCheckMs` on each Worker instance. So a call reads the session twice only when that answer has run out.
- `cachedUserId` (presence.ts, kept `CAPACITY.presence.sessionCacheMs`), `residentGate`, admin and trades: their own reads.

**Step 1, count.** Split the reads by who asks (the load test's counter names only the table). If most come from calls whose gate answer was kept, step 2 saves little and step 3 is the real question.

**Step 2, no new staleness.** When the gate does read, have its one statement bring the account's columns too, and hand the row to `userFromToken` for that same request only (keyed by the Request, never by the token). One read where there were two.

**Step 3, a decision first.** Keeping the account across calls for a few seconds saves the most, but a sign-out, "Sign out everywhere", a closed account or a held name would lag that long on other instances. Presence already accepts this for reads; coins, trades and sign-in must not. My advice: only for a named list of GETs, if step 1 shows it's needed.

**Must hold, with tests**
- Signed out, expired, banned or closed: refused on the very next call on the same instance, as today (`forgetToken`, `forgetUser`, `forgetBanChecks`).
- A sign-in or sign-out inside a request never uses the row read at its start.
- The gate still lets a request through when its read fails; `userFromToken` then reads for itself, and an overload there is "busy".
- `arrival.test.ts`: lower its per-call numbers in the same PR. `ban-sign-in.test.ts` and `sign-in-races.test.ts` pass unchanged.

## Also in this job (from #1617's second look, Dec 22; both read in the code, not run)
- **A sign-in that waits says nothing.** The loading screen is gone by then, so `loadStep("busy")` shows nothing and the sign-in button stays busy for up to two minutes. Show the busy
  line's own words in the sign-in box, in room it already has (nothing moves), at every key size.
- **The wrong account until the next load.** `verifyEmailCode` takes `state.profile.user.signedIn` as "the wait worked". Already signed in to another account, with the two minutes run
  out, the old profile passes. Check `state.failed` too, with a test that fails without it.
