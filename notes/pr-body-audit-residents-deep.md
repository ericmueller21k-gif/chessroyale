## Residents: the 1 v 1 deep check's route is served

**Lane: full** (fair play). **Label: `full-e2e`.** Branch `claude/audit-residents-deep`, from main at `ec334540`. The outside audit of
Dec 4, pass 2a, finding 1; the triage is `notes/audit-pass1-triage.md` on `claude/director-notes`.

`handleResidents` kept a hand-written list of its paths apart from the branches that serve them, and `/api/admin/residents/deep` wasn't
on it, so its GET and POST were 404 and no 1 v 1 deep check ever ran. The residents' program counted `deep-list-404` in its heartbeat and
went on. No test caught it because the server's tests call the deep functions directly, the program's tests fake the server, and the
admin gate test's hand list left it out too.

- `RESIDENT_ROUTES`: one list, read by the router.
- A test reads every `/api/admin/residents…` path the program calls in `scripts/residents/` and checks each is on the list and answered,
  so the program and the router can't drift apart again.
- GET and POST tests on `/deep`; the gate test lists it.
- Docs: `docs/decisions/2026-12-04-audit-residents-deep.md`; a rule in `docs/areas/fairplay.md`.

**What players see:** nothing directly. Once deployed, the residents' program starts reading 1 v 1 sides with the full network, and
players pooled by 1 v 1 can be released by its rule again.

**Checks changed (old → new):** `accounts-audit.test.ts`'s admin routes list gains `GET /api/admin/residents/deep` (a route added, none
changed). New: two tests in `residents.test.ts` (both fail on main).

**Run here:** typecheck; server unit tests (140 files, 2,414 tests). Head fc89329a.
