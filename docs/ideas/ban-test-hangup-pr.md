# Main's red of Dec 11 (the ban test's hang-up): the tests' own requests never reuse an idle connection

Main's run 48720161792 (on 47ddba861) was red only because `e2e/fairplay.spec.ts:74` [phone] passed on its retry. Its first try died
with `apiRequestContext.post: socket hang up` on `POST /api/e2e/sql` (`localSql`, line 108). The cause was in the test setup, not in the game; nothing player-visible changes.

## Cause
- **Not the ban gate:** the gate skips `/api/e2e/sql` (index.ts:270), a gate error lets the request through, and any thrown error becomes a
  plain 500. The Worker always answers and never closes a connection, so players can't hit this.
- **The local server closes a connection that has sat idle for 5 s** (workerd: measured at 5,000 ms three times, with no `Keep-Alive`
  header that says so). `page.request`, the `request` fixture and `route.fetch()` run in Node. In each worker they share one kept-alive
  pool, Playwright's `httpHappyEyeballsAgent`, which has no idle limit (Node honors a server's hint only when the agent has a timeout).
  A request written to a pooled connection just as the server closes it gets no answer. In CI's retry the same call came 5.07 s after
  the context's last request.
- **Reproduced:** a request sent 4,975–5,005 ms after the last one: 1 of 31 hung up (at 4,996 ms), with CI's exact error. Chromium's own
  fetch at the same gaps failed 0 of 42, because a browser sends such a request again on a new connection and Node doesn't.
- **Why it came back:** on Nov 14 the same race hit live-window's `route.fetch` (ECONNRESET), and got a retry in that one test only.

## Fix
- `playwright.config.ts` `noIdleReuse()`: turns keep-alive off on that agent in every process that loads the config (the runner and each
  worker). Each Node-side request now opens its own connection, which closes after its answer, so no idle connection is ever reused. If a
  future Playwright moves the agent, the run stops with a message instead of silently losing the fix.
- The same function sends each of those connections to `localhost` straight to 127.0.0.1, where the local server listens. In CI a new
  connection cost 300 ms: the container lists `localhost` as ::1 first, and the agent waits a fixed 300 ms before it tries the next
  address. This PR's first run paid that on every Node-side request (`connect` 301 ms on each), which moved the tests' timing (see
  shop.spec:2385 below). The request still says `Host: localhost`.
- `e2e/live-window.spec.ts:114`: its retry for the same cause is removed. Docs: `docs/areas/ops.md` (CI e2e), `.claude/LESSONS.md` (the
  Nov 13 entry, rewritten in place) and `docs/decisions/2026-12-11-e2e-no-idle-reuse.md`.

## shop.spec:2385 (the locker tap), red on this PR's first run
It failed 4 of 4 in shard 3 (run 48731173969) and passed on main. Its last step routes the locker's save to a 500, and the save reached
the server unrouted. [Decision](../decisions/2026-12-11-shop-keepalive-route.md).
- **Cause, in Chromium:** the app sends the save with `keepalive` (`saveLook`, Dec 5). Once the service worker has the page, Chromium
  lets DevTools see a keepalive request only if interception was on before the worker took the page. Turned on later, the request is
  never paused (`Fetch.requestPaused` never comes, only `Network.requestWillBeSent`), so Playwright makes no route call, no request event and
  no trace entry. Other requests are paused either way.
- **The race in the test:** stage 2 ends with `unroute` (interception off), then a reload; the last step's `page.route` turns it on
  again. In CI the worker took the reloaded page about 2.1 to 2.3 s after the first load. Its trace shows the sounds and engine files
  after the second reload served from the worker's cache (0 bytes); after the first reload they came from the network.
- **Why only on this PR:** each of the test's own requests now opens a connection, and in CI's container that costs 300 ms. The trace
  shows `connect` 301 ms on every one: Playwright's happy eyeballs tries `::1` first and waits 300 ms before 127.0.0.1. Main reuses a
  connection (`connect` -1). The test's two requests after its first load moved its last route about 0.6 s later, past the worker. On
  main it came about 0.2 s before.
- **Proof (local, CI's Chromium 141.0.7390.37, the `crNetworkManager` events logged):**
  - With the route on since before the load, a keepalive save was routed with the page not yet under the worker, after the worker took
    it, and after a reload under it. With the route added after the worker took the page (or after `unrouteAll`), it went unrouted.
    The same fetch without `keepalive` was routed every time.
  - The test with a 3 s pause before its last route (the worker first, as in CI): 0 of 2 passed, with CI's exact error. With the fix and
    the same pause: 3 of 3 passed, and the page was never under the worker.
  - Without the pause the test passes here (the worker comes later): it never reproduced on its own, as the brief found.
- **Fix:** this test runs with `serviceWorkers: "block"`, the way the routing tests in town, profile and town-street-load do. The other
  keepalive routes (`/api/results`: xp-rewards, `showSoloCoins`) are added before the page loads and kept, so they're seen. The rule is
  in `.claude/LESSONS.md` (the Nov 13 entry).

## Changed checks (old → new)
- None. `e2e/fairplay.spec.ts` (a guard, `docs/rules/eric.md`) is untouched.
- `e2e/live-window.spec.ts:114`: `route.fetch(...).catch(() => route.fetch(...))` → `route.fetch(...)`. This removes a transport retry;
  every check in the test stays as it was.
- `e2e/shop.spec.ts` (the locker tap): every check unchanged. It now sits in a `test.describe` with `serviceWorkers: "block"` (not a
  guard test).

## Proof (local, this container)
- Connections for 20 requests, gaps from 20 ms to 1 s: without the fix, 1 connection made and 19 requests on a reused one. With it,
  20 made, 0 reused, none left idle.
- Gap sweep with the fix, 4,985–5,005 ms, three passes: 0 of 63 hung up (1 of 31 without it).
- The connection cost, with CI's answer for `localhost` (::1 first) fed through the agent's own lookup hook, 10 requests each: keep-alive
  off alone, 301–311 ms per request (CI's figure); with the 127.0.0.1 step, 0–2 ms. Still 20 connections for 20 requests, and the server
  still sees `Host: localhost:<port>`.
- `fairplay.spec.ts:74` on both projects and `live-window.spec.ts:114` (computer): passed. e2e typecheck: passed.

Lane: targeted (test setup only; no change to the ban gate, sign-in or the server). The config is a shared foundation: every e2e spec runs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtjfm7qdPjhr9EbJ6B
