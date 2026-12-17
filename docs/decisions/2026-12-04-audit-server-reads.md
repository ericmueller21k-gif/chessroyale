# Server reads that grew with the data, and a lobby closing mid-connect (Dec 4, 2026)

The outside audit of Dec 4, findings 5, 6 and 9 (`notes/audit-pass1-triage.md` on `claude/director-notes`).

- **The case lists** (`admin.ts` `openCases`, finding 5) read up to 500 cases and then four queries each, up to 2,001 a request, past
  D1's 1,000 at about 250 cases; the reviewer's run reads it too. Each case's reports, fair-play matches, latest strength and open
  appeal are now subqueries of the one query, each by its own index. The test's 400 cases took 1,601 queries before and take 1 now.
- **The games played today** (`live.ts` `gamesPlayed`, every 5 minutes) filtered `results` by time with no index that leads with it, so
  it scanned every result. New index `results_played ON results (played_at)`; the schema's fingerprint changes, so it's made on the next
  deploy.
- **Your profile** (`profile`, on every GET /api/me) read every result of the account. It now reads each mode's sums (one GROUP BY), the
  latest rating that counts and the 10 latest results. `publicProfile` still reads all of a player's rows for its raid and rating stats;
  that's a follow-up if profiles get heavy.
- **A lobby closing while a socket connects** (`lobby-do.ts` `fetch`, finding 9): the record was read after awaits without a check, so a
  close in between threw after the socket was accepted. Now every await comes first, the record is checked after each, and the socket is
  accepted last, so a lobby that closed answers 404 with no socket left open.

Tests: `fairplay-admin.test.ts` (one query), `live.test.ts` (the plan uses `results_played`), `accounts.test.ts` (the rows a profile
reads), `lobby-do-stale-core.test.ts` (the close mid-connect, which threw the audit's TypeError before).

**Pass 2a (Dec 4), findings 3 and 6:**
- **A result's `team` and `avgScore`** were bound raw: POST /api/results spreads the device's body into `recordResult`, so a row could
  hold up to a body's 256 KB of text. Now `team` is "w", "b" or null, and `avgScore` a finite number held within ±1,000,000, else null.
- **POST /api/engine/score** read its whole body with `request.json()`, from anyone, before any check. It now reads at most 4,096 bytes
  (`ENGINE_SCORE_BODY_MAX`, the container's own limit) through body.ts and answers 413 past it. A position Stockfish refuses is still
  turned away before the caller's daily call is spent, as the route promises.
- **POST /api/1v1/judge** read all of `request.text()` before checking `JUDGE_BODY_MAX`; it now reads within the cap (`readCapped`).

Tests: `accounts.test.ts` (the two fields), `engine-server.test.ts` (a 20 MB and a 40 MB chunked body: 413, and only the cap plus a
chunk or two read; main read all of each).
