# Invocation logs off: the IP promise kept (Dec 3, 2026)

The accounts audit, section 2: the privacy page says "We never keep your IP address", but `wrangler.jsonc` had Workers Logs on, which keep
Cloudflare's own line for every request for up to 7 days. Cloudflare's docs say that line holds the request's details without listing
them, so it may hold the address, and its URL holds Google's `?code=&state=` and `/api/me?name=`. The call: turn those invocation logs
off (`observability.logs.invocation_logs: false`, production and staging) and keep the sentence. Ops keeps everything it reads: our own
lines (`matchmaker:`, `live hub:`, every error with its route pattern and code, never an address or a query; DEPLOY.md, "Monitoring"), the
Metrics tab's requests, errors and CPU, and `/admin/ops` from D1. Lost: a per-request line to search after the fact, which nothing used.
Guard: `server/test/accounts-audit.test.ts`.
