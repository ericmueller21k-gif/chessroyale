# The API routed past the service worker (Dec 2, 2026)

**What:** main's run on e4d5f07d went red on a retry-only pass of `town.spec.ts:225` ("an old tab after a deploy"): the next worker
installed and sat "installed" for 60 s with no page request open (the same failure as Nov 19, after the Nov 29 music-off change).

**Why:** a worker with a fetch handler is sent every request of every tab it controls, the API's too, though ours passes those on. When
the next worker is installed and has called skipWaiting, Chrome stops the old one as soon as it is idle. A town heartbeat
(`POST /api/town/here`) that arrived as it stopped started it again. In Chromium a fresh start clears the "stop as soon as idle" mark
(`StartWorkerInternal` resets `needs_to_be_terminated_asap_`), so the restarted worker waits for 30 s without any event, and the
heartbeats (every 5 s) and live counts never gave it that. The new version waited until Chrome's 5-minute limit. A player's tab in the
town after a deploy did the same thing.

**The call:** fix it in the app. The worker routes `/api/*` straight to the network as it installs (`routeApiPast` in `sw-template.js`,
Chrome's static routes). An API request then never wakes or restarts it, and a phone no longer keeps the worker running just to pass the
API on. A browser without routes, or one that refuses them, installs as before, and the fetch handler still lets the API pass. The test
is unchanged.

**Proof:** a temporary repro (CDP and a held install, not committed): stop the old worker, send one API request, and let the next
worker's install finish while that request starts the old one again (a 1.5 s worker start, as on a slow phone). Before the fix, 12 of 12
runs stuck with CI's message. After it, 16 of 16 took over, the request never starting the old worker. The real spec passed 24 of 24 on
4 cores with 6 at once. `sw-versions.test.ts` checks the route and that an install without one still works.
