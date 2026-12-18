**Load test follow-ups: the schema run under a D1 overload, staging.sh, and a local 500-player run**

**What changed**
- `schemaRun` (packages/server/src/accounts.ts) migrates only when `meta` really doesn't exist ("no such table"). Any other error on the version read now fails the request. Before, an overloaded D1 read as "no schema yet", so every new instance sent the whole schema batch into a database that was already refusing work.
- When D1 says it's overloaded (new `d1Overloaded`), the schema batch and the columns read no longer fall back to sending one statement at a time.
- `staging.sh run` names each report `staging-N-YYYYMMDD-HHMM`, so an older report is never overwritten. `down` checks that the Worker no longer answers and the database is gone, and exits 1 if either is still there.
- A local 500-player run against `wrangler dev`: `reports/load/local-500-dec.md`, with its findings at the top.
  - 496 of 500 players reached a match. The 4 that didn't were wrangler's local proxy dropping /api/play.
  - The first choke point is the arrival path: /api/me, /api/play and /api/quests each take about 2.2 s at p90.
  - The biggest steady cost is `SELECT sessions`, at 3.35 per player per minute (`userFromToken` has no cache).
- Decision: `docs/decisions/2026-12-18-schema-run-overload.md`. `docs/areas/ops.md` is updated.
- Not done: answering an overload with a 503. The app reads a 503 on the coin and key paths as "the shop is resting", so that is a money-path change, left for later.

**Review fixes (Dec 18, fa45ce7):** the ledger triggers' catch goes on only for a refused statement and rethrows an overload or reset, so the version isn't written without them. One predicate, `refusedStatement = /SQLITE_/`, now gates all three fallbacks (`d1Overloaded` is gone). In staging.sh, `down` needs a positive sign the Worker is gone: wrangler's 10007, or HTTP 404 with the Access headers. With no config it deletes by `--name chessroyale-staging`, and "nothing left" exits 0. accounts.md says which errors fail the request. Delta re-review running.

**Player-visible changes:** none. During a D1 overload, the requests that fail would have failed anyway. They just stop adding schema work.

**Lane:** full (sign-in and stored data: `ensureSchema` is shared, so every e2e spec runs). The code change is about 10 lines.

**Tests:** typecheck passes. `schema-fast.test.ts` passes 15/15, including 4 new tests; 3 of the new ones fail without the fix. The accounts, accounts-audit and account-data tests pass (103 across 4 files). The staging.sh teardown probe was checked against a fake live server, a dead port and an unrelated page. Nothing touched Cloudflare.

**Changed checks (old → new):**
- schema-fast.test.ts, the fake D1's refusal: "refused: <sql>" → "D1_ERROR: refused: <sql>: SQLITE_ERROR" (worded as D1 words one; the two tests using it keep their expectations).
- schema-fast.test.ts, describe "an overloaded D1…" → "…; a fallback runs only on a refused statement" (its 4 tests unchanged).
- New: 4 tests ("an overloaded D1: the schema run adds no work"), plus "the ledger's triggers one at a time overloaded|reset…: the run fails, the version stays, and the next run makes them"; an optional `error` field on the test's fake D1.
- staging.sh `answers` (any reply without "paused" counted as gone) → `worker_gone` (wrangler's 10007, else HTTP 404). No repo test covers it; it was checked against local fakes, 13/13.
- No guard test touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
