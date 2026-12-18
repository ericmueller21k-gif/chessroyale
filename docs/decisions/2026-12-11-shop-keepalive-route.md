# The locker tap's test runs without the service worker (Dec 11, 2026)

`e2e/shop.spec.ts`'s locker tap test failed on all 4 tries in #1357's CI run, though main passed it. Its last step routes the locker's
save to fail it, and the save went to the server unrouted. The cause, proven locally on CI's Chromium (141): the app sends the save with
`keepalive` (account.ts `saveLook`, Dec 5). In a page the service worker has taken, Chromium shows a keepalive request to DevTools (so to
`page.route`) only if routing was on before the worker took the page. Turned on later, the request is never paused: no route, no request
event, nothing in the trace. Other requests are routed either way. The test turns its routes off and on around a reload, and in CI the
worker takes the page about 2 s after the first load. #1357 made each of the test's own requests cost 300 ms more in CI, and its two
after the first load moved the last route past the worker. On main it came about 0.2 s before: a race main was narrowly winning.

The fix removes the race: this test runs with `serviceWorkers: "block"`, as the routing tests in town, profile and town-street-load do.
Its checks are unchanged. A test that keeps the worker and routes a keepalive request (`/api/results`: xp-rewards, `showSoloCoins`)
adds its route before the page loads and keeps it; those already do. Proof: `docs/ideas/ban-test-hangup-pr.md`, "shop.spec:2385".
