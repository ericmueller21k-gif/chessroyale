## Flake: town.spec.ts:225, the next service worker never took over (a real bug, fixed in the app)

**What was found.** Our worker passes every `/api/` request on, but the browser still wakes it for each one. When the next worker is
installed and has called skipWaiting, Chrome stops the old one as soon as it is idle. A town heartbeat (`POST /api/town/here`) that
arrived as it stopped started it again. In Chromium a fresh start clears the "stop as soon as idle" mark (`StartWorkerInternal` resets
`needs_to_be_terminated_asap_`, `service_worker_version.cc`), so the restarted worker waits for 30 s without any event before it lets go.
The heartbeat (every 5 s) and the live counts never allowed that, so the new version waited until Chrome's 5-minute limit. The test's
"requests still on their way" was empty because the request that did it came and went. A player's tab in the town after a deploy had
the same wait, unseen. Found with a log of every event inside the worker plus CDP's `ServiceWorker` view, run under load: one stuck run
in 24 showed the old worker stopping and starting again within the same 14 ms as a heartbeat.

**The fix.** `sw-template.js`: as it installs, the worker routes `/api/*` straight to the network (Chrome's static routes,
`routeApiPast`), so no API request wakes or restarts it, and a phone no longer keeps the worker running just to pass the API on. A
browser without routes (Safari, Firefox), or one that refuses them, installs as before, and the fetch handler still lets the API pass.
town.spec's failure message now adds each worker's running-status history from CDP (diagnostic only).

**Proof.**
- Deterministic repro (temporary, not committed: CDP stops the old worker, one `/api/status` request, the next worker's install held
  until that request has started the old worker again, with a 1.5 s worker start as on a slow phone). Before: **12 of 12 stuck**, with
  CI's exact message. After: **16 of 16 took over**, and the request never started the old worker.
- The real spec, `town.spec.ts:225` on the phone project, 4 cores with 6 at once: **24 of 24** passed, then 8 of 8 with the test's
  diagnostic change.
- `sw-versions.test.ts`: 20 of 20 (2 new). `npm run typecheck` is clean.
- Run locally with Chromium 158 (this box's). CI's 141 supports the same routes (since 123/124).

**Lane:** targeted. `sw-template.js` is a shared foundation in `e2e/areas.json`, so CI runs the whole suite.

**Player-visible changes:** none on screen. After a deploy, an open tab's new version now takes over at once rather than after up to
5 minutes, and API calls skip the worker.

**Checks changed (old → new):** no check changed or removed. Added: `sw-versions.test.ts`, "as it installs, the worker routes every
/api/ request straight to the network" and "a browser without routes, or one that refuses them, still installs, and the fetch handler
lets the API pass". town.spec.ts:225's failure message gained the workers' runs; its checks are the same.

Docs: `docs/decisions/2026-12-02-sw-api-routes.md`, `docs/areas/ops.md` ("A deploy and the tabs already open"), the story at the end
of `docs/history/lessons.md`, and its rules in `.claude/LESSONS.md` under "Servers: everything ends".
