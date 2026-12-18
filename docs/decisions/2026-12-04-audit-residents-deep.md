# The 1 v 1 deep check's route (Dec 4, 2026)

The outside audit of Dec 4, pass 2a, finding 1 (`notes/audit-pass1-triage.md` on `claude/director-notes`).

**What was wrong.** `handleResidents` kept a hand-written list of its paths apart from the branches that serve them, and
`/api/admin/residents/deep` was missing from the list. Its GET and POST were 404, so the residents' program never got a side to read: it
counted `deep-list-404` in its heartbeat's errors and went on. No 1 v 1 deep check ran, and players pooled by 1 v 1 couldn't be released
by its rule, which waits for deep checks on their pool games.

**Why no test caught it.** The server's tests call `residentsDeepList` and `residentDeep` directly, the program's tests fake the server's
answers, and the admin routes' gate test lists its paths by hand and left this one out too. Nothing ran the program's own paths through
the real router.

**What changed.** One list, `RESIDENT_ROUTES`, read by the router. A test reads every `/api/admin/residents…` path the program calls in
`scripts/residents/` and checks each is in the list and answered (never Not found), so a new route the program uses can't be left out
again. The deep route has its own GET and POST test, and the gate test lists it.
