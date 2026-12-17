# A guest signing up in place is deleted (Dec 14, 2026)

**Why:** since #1415 the API passes only a signed-in account to a sign-in (`joining`), so the guest part of `signInOnce`'s "add a way in"
branch (ending the guest's sessions, counting `signup` and `signupAfterGuest`) could not run; both reviews of #1419 said so. It is deleted.
A guest's new email or Google id makes a new account, which counts `signup` as before.

**What changed:** the branch now only serves a signed-in account adding its first email or Google id (unchanged: the `IS NULL` update,
`stillSo`, adoptGoogleEmail, keptIdentities). `signupAfterGuest` (always 0 since #1415) is gone from `funnel.ts` and the ops page.

**Calls made:** no migration: the counts are `meta` keys, and `funnelCounts` skips a kind it doesn't know, so old `signupAfterGuest` keys
stay and are never shown. Tests still sign a guest up in place directly as a quick way to make an account; it now keeps the guest's
session, so three fixtures use that session instead of making a second.
