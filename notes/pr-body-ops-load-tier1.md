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

**Player-visible changes:** none. During a D1 overload, the requests that fail would have failed anyway. They just stop adding schema work.

**Lane:** full (sign-in and stored data: `ensureSchema` is shared, so every e2e spec runs). The code change is about 10 lines.

**Tests:** typecheck passes. `schema-fast.test.ts` passes 15/15, including 4 new tests; 3 of the new ones fail without the fix. The accounts, accounts-audit and account-data tests pass (103 across 4 files). The staging.sh teardown probe was checked against a fake live server, a dead port and an unrelated page. Nothing touched Cloudflare.

**Changed checks (old → new):** none changed or removed. Added 4 tests in packages/server/test/schema-fast.test.ts ("an overloaded D1: the schema run adds no work"), plus an optional `error` field on the test's fake D1.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
