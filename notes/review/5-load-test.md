PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1450 (draft, not merged). Repo is public. The full report is reports/load/staging-1000-dec.md on the branch.

# A 1,000-player load test on staging

Eric asked for one load test of 1,000 simulated players on the staging copy of HunChess (never production), the same shape as October's runs, at a small cost, with a report comparing the numbers to October's, naming the first thing that would break at 5,000, and estimating the run's cost. This PR updates the simulated player to make the calls today's app makes, adds the run's report and raw output, and records the run in the ops area page and a decision note. It contains no server changes: every problem found is a proposed item in the report.

## Where
- Branch `claude/load-test-dec`, based on `origin/main` at `ae7df42e` (2 commits: `5bd40e7e`, `6843fa42`).
- `scripts/load/player.ts`: the simulated player. It adds `GET /api/status` and `GET /api/events` at start and every 60 s until it leaves (as `packages/app/src/status.ts` and `packages/app/src/events.ts` do), `GET /api/quests` once on home (as `packages/app/src/quests.ts` `useQuests` does from `screens/Home.tsx`), and the in-match heartbeat as `/api/live?busy=1` (as `packages/app/src/live.ts` does in a match). `run()` is split into `run()` (the page's minute timer) and `visit()` (the old body).
- `reports/load/staging-1000-dec.md`: the analysis (side by side with October, the cause, per-call D1 costs, 5,000 outlook, cost, proposed items, open questions, how the numbers were read).
- `reports/load/staging-1000-dec-raw.md`, `reports/load/staging-1000-dec.json`: the generator's own output for the run (renamed from `staging-1000.*`, which the script writes and which had overwritten October's files; October's were restored from git).
- `docs/areas/ops.md`: one paragraph under "Tests" on the last staging run.
- `docs/decisions/2026-12-17-load-test-1000-dec.md`: the calls made.

## Design calls
- **Generator updated rather than left as October's.** The brief asked for today's protocol. Not faked, and stated in the file's header: "many judges" (the generator sends no `speed` message, so the lobby's host scores every round, as it does with fewer than two capable devices), the `/town` page, and global chat (off by default for guests).
- **Quick chat kept in the generator.** Guests can't send any chat since Dec 3 (`packages/server/src/typed-chat.ts` `socketRefusal`), so on all-guest staging every line is refused (`chatNo typed` 246). The refusal path is cheap, and keeping the sends keeps the shape for a future run with signed-in players.
- **Two generator processes** (`staging.sh run 1000 60 300 2`). October's single process ran at 125% of a core, which inflated its round trips. This run peaked at 21% per process.
- **One warm-up `GET /api/me` before the run,** so a brand-new database's first schema creation isn't part of the measurement (October's first, cold-database run was dominated by it: `reports/load/staging-1000-cold-db.md`).
- **Totals come from Cloudflare's analytics, not `/api/ops/stats`.** That endpoint counts in one Worker instance's memory, and the end-of-run read lands on one instance: it saw 3,552 D1 reads, while D1's analytics show 43,428.
- Decision file: `docs/decisions/2026-12-17-load-test-1000-dec.md`.

## Where to look hardest
- **`scripts/load/player.ts` `run()` / `visit()`.** `pageTimer` must be cleared on every exit path, or a failed player keeps polling forever and inflates later numbers. It's cleared in a `finally` around `visit()`, and `visit()` returns on every failure (`fail()`) or after the lobby promise resolves. Check that no early `return` in `visit()` escapes before the WebSocket's `resolveDone` (the old code's shape is unchanged there).
- **`/api/quests` is fire-and-forget (`void`).** A failure is counted as an error (`quests 500`, 332) but doesn't fail the player, as in the app, where home still shows without quests. So "playersFailed" counts only `/api/me` and PLAY failures.
- **How the cause was read:** Workers Observability query API, error-level lines for `chessroyale-staging` between 07:55 and 08:10 UTC, grouped by message: 574 × `D1_ERROR: D1 DB is overloaded. Too many resources consumed within a 10 second window`, plus 2 × "schema: columns read a table at a time (... overloaded)" and 2 × "ledger trigger not made: ... overloaded". Grouped by path: `/api/me` 240, `/api/quests` 134, `/api/live` 121, `/api/events` 50, `/api/play` 33.
- **D1 per minute:** GraphQL `d1AnalyticsAdaptiveGroups` for the staging database id `1add2b69-...` (from the teardown output). Check that the ramp minute (07:59) holds all arrivals: the run started at 07:59:00.8, with a 60 s ramp plus up to 10 s on home, so some arrivals spill into 08:00 (3,628 reads).
- **Per-call statement counts** (37 for a new guest's `/api/me`, and so on) came from a local `wrangler dev` with `OPS_STATS`, one guest, one call at a time, with the stats reset between calls. A single local instance's counters are complete. Worth re-deriving one by hand from `packages/server/src/accounts.ts` profile building.
- **Telling staging's Durable Objects from production's:** the deleted staging namespaces show as `__unknown__` in analytics. They were identified as the ids missing from the account's current namespace list. Production's ran at the same time, so their rows must not be counted.
- **The claimed feedback loop:** `packages/server/src/accounts.ts:566`, `schemaRun`: `sql.first("SELECT value FROM meta ...").catch(() => null)`. An overloaded read becomes `at === null`, and the whole schema batch runs. Confirm that is what the two log lines mean.
- What must never happen: a load test against production (`run.ts` refuses any hunchess.com URL; the run used the workers.dev staging URL), or a secret in the repo (the `.json` has `headers: undefined` and no ops key; checked by grep).

## Tests
- None added or changed: the generator is a script that ships nowhere, and the PR changes no app or server code.
- Proven by running it: a 40-player and a 100-player local smoke against `wrangler dev` (no errors; picks, votes, host scores and the new calls all answered), then the staging run itself.
- `tsc` on the generator against today's `packages/chess/src/protocol.ts` types compiles apart from the long-standing missing `@types/ws`.
- Not tested: signed-in players (staging has no sign-in), many judges, the town page, and the quick-chat relay (guests can't chat).

## Try it
Nothing to try on hunchess.com: this changes no player-facing code. To reproduce (needs the director's OK for a staging run and a token with Workers Scripts, D1 and Analytics rights): `scripts/load/staging.sh up`, then `scripts/load/staging.sh run 1000 60 300 2`, then `scripts/load/staging.sh down`. Then check the Worker is gone (the Cloudflare dashboard's Workers list, or the API), since `down` can print a KV auth error.

## Out of scope
- Any fix. The report proposes 9 items with sizes: (1) `schemaRun` rethrows non-"missing" errors, small; (2) `/api/me` reads each table once and batches, from 37 statements to about 15, medium; (3) D1 overloaded becomes a 503 "busy" with retry, never a 500, small to medium; (4) cut `/api/events`' per-minute per-player reads, small; (5) batch the quests deal, small; (6) D1 read replication or the live hub's memory for hot reads, large; (7) investigate the 23 away removals, small; (8) `staging.sh` stops overwriting reports and checks the Worker is gone, tiny; (9) a staging test sign-in to load-test signed-in players, medium.
- A 5,000 run (Eric: later; it would fail the same way until items 1 to 3 land).
- Open question for the reviewer's eye: 23 of 323 players were removed by the 50 v 50 away rule (4 misses), which the generator's 3% deliberate misses shouldn't cause. It's either a generator bug (missing its team's turns) or lost picks on the server. The Lobby Durable Object showed 41 errors in analytics with nothing logged.
