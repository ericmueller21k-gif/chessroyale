# The accounts audit's review fixes (Dec 3, 2026)

The review of #1193, beside [long codes](2026-12-03-long-codes.md): `/admin/events` checks `adminSession` like every admin page (M2), and
one table test covers every admin page and `/api/admin/` route, failing when a new one isn't in it. A guest signing up in place loses its
session in the batch that attaches the identity (S1). Adding a Google account to an account that signs in by email emails its owner (S3's
minimum). Turnstile's token must be solved on this site (N3); a guest whose erase keeps failing is retried a day later (N6). Calls: the
test-account and resident routes make sessions while `PAUSE_SIGNIN` is on, on purpose (service paths, N5). **Deferred:** a Settings list
of ways in with Remove (S3's real fix: a new screen, the hub lane), and a per-caller cap on making guests (S4: a second edge rate limit
would also cap schools and the e2e behind one address; for the ops lane with numbers).
