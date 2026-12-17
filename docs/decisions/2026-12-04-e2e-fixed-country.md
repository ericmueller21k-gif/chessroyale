# The e2e server's country is the same on every runner

Dec 4, 2026. PR #1221's full run failed events.spec.ts:37 and :101 on shard 2 only, on both projects and both tries: Register stayed
disabled with "The Weekly Cup is open to players in the US and Canada for now." That shard's runner was in Azure's Chile region
(chilecentral); the other 14 were in the US. `wrangler dev` (Miniflare) fills `request.cf` from workers.cloudflare.com/cf.json, which
reports the machine's own country, so the server read CL. Main failed the same way given a Chile `cf.json`, so the PR wasn't the cause.

The call: `playwright.config.ts` sets `CLOUDFLARE_CF_FETCH_ENABLED=false`, and Miniflare uses its fixed `request.cf` (country US, continent
NA, Austin) for the webServer and for the specs that start their own wrangler. The tests no longer depend on where GitHub runs them, and
the matchmaker's region (`request.cf.continent`) is fixed the same way. No test or game code changed.
