## Server reads that grew with the data, and a lobby closing mid-connect

**Lane: full** (stored data: a new index; fair play's review page). **Label: `full-e2e`.** Branch `claude/audit-server-reads`, from main
at `ec334540`. The outside audit of Dec 4, findings 5, 6 and 9; the triage is `notes/audit-pass1-triage.md` on `claude/director-notes`.

- **`openCases`** (the review page and the reviewer): four queries a case, up to 2,001 a request, past D1's 1,000 at about 250 cases.
  Now one query, each case's reports, matches, latest strength and open appeal as subqueries by their own indexes.
- **`gamesPlayed`** (every 5 minutes) scanned every result: new index `results_played ON results (played_at)`.
- **`profile`** (every GET /api/me) read every result of the account: now each mode's sums, the latest rating that counts and the 10
  latest results. `publicProfile` is unchanged (a follow-up if profiles get heavy).
- **A lobby closing while a socket connects** threw after accepting the socket: now every await comes first, the record is checked after
  each, and the socket is accepted last (404 if it closed).
- Docs: `docs/decisions/2026-12-04-audit-server-reads.md`; hub and ops pages (a rule for reads that grow).

**What players see:** nothing.

**Checks changed (old → new):** none changed or removed. `lobby-do-stale-core.test.ts`'s harness also returns its `sql` and sockets for
the new test. New: `fairplay-admin.test.ts` (1,601 queries on main → 1), `live.test.ts` (the plan uses `results_played`),
`accounts.test.ts` (the rows a profile reads: 301 → 16), `lobby-do-stale-core.test.ts` (the close mid-connect: main throws the audit's
TypeError).

**Run here:** typecheck; server unit tests (140 files, 2,415 tests).
