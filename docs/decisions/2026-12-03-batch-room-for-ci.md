# Batch sims leave room for CI; mockup branches are cleaned up (Dec 3, 2026)

The Dec 3 bloat sweep (notes/pipeline-audit-2026-12-03.md, N2): early Dec 3, batch sims queued up to ~70 runners alongside main's e2e, and two main runs waited 110 and 126 minutes for shards, though the tests themselves ran no slower.
- `batch.yml`'s runners run at most 20 at once (`max-parallel: 20`). A 40-runner job (Eric, Dec 2: "Don't we have 40") still asks for 40; it takes about twice as long, while main's 19 jobs always fit beside it. Several batches dispatched together can still fill the runners: dispatch them one after another.
- `branch-cleanup.yml`'s 3-day rule now also covers `claude/*-mockup*`, `claude/*-preview` and `claude/*-design` (the sweep's Q2, the half left from Nov 30).
