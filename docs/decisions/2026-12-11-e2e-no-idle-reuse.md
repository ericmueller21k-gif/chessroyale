# The tests' own requests never reuse an idle connection (Dec 11, 2026)

The ban guard's `localSql` (fairplay:74) got "socket hang up" on main. The game wasn't at fault. The local server (workerd) closes a
connection idle for 5 s, and Playwright's Node-side requests reuse kept-alive connections with no idle limit, so one sent at that moment
met the close. A browser sends such a request again; Node doesn't. The same race hit live-window on Nov 14 and got a retry in that one
test, so it came back elsewhere. Eric, Nov 13: "fix the cause, not add a checker". So `noIdleReuse` (playwright.config.ts) gives each
Node-side request its own connection, and live-window's retry is gone. Measurements: docs/ideas/ban-test-hangup-pr.md.

A connection per request cost 300 ms in CI (#1357's first run: `connect` 301 ms on every one). CI's container lists `localhost` as ::1
first, where the local server doesn't listen, and Playwright's agent waits a fixed 300 ms before it tries the next address. That moved
the tests' timing and exposed a race in shop.spec's locker tap (docs/decisions/2026-12-11-shop-keepalive-route.md). So `noIdleReuse`
also sends each of these connections to `localhost` straight to 127.0.0.1, where the server listens; the request still says
`Host: localhost`.
