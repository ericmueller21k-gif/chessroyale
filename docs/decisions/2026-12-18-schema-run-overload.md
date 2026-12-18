# The schema run under a D1 overload, and staging.sh's checks (Dec 18, 2026)

**Lane:** ops. **Asked:** the director's lane hour: the load test, or an open item on `docs/areas/ops.md`.

The Dec 17 staging run ([report](../../reports/load/staging-1000-dec.md)) listed fixes. Two are small and need no say from Eric:

- **Item 1, the schema run.** `schemaRun` read a failed version read as "no schema yet", so under a D1 overload every new Worker instance
  sent the whole schema batch into a database that was already refusing work. Now only "no such table" means a fresh database, and any
  other error fails that request. The one-at-a-time fallbacks (the schema batch, the ledger's triggers, the columns read) run only for
  a statement D1 refused, whose error names SQLite's code (`refusedStatement`); an overload or a reset fails the request, so a trigger
  is never passed over for good (review of #1505). Unit tests in `schema-fast.test.ts`.
- **Item 8, `staging.sh`.** `run` names each report by date and time, so it never writes over an older one. `down` deletes by name
  when the config is gone, and counts the Worker gone only on a positive sign: wrangler's "does not exist" (code 10007), or else a
  404 from its address. Otherwise it exits 1.
- **Not item 3 (an overload answered as 503).** The app already reads a 503 as "the shop is resting" on the coin and key paths, so it is
  a money-path change and needs the full lane.

The local run: [local-500-dec.md](../../reports/load/local-500-dec.md).
