# The tests' own requests never reuse an idle connection (Dec 11, 2026)

The ban guard's `localSql` (fairplay:74) got "socket hang up" on main. The game wasn't at fault. The local server (workerd) closes a
connection idle for 5 s, and Playwright's Node-side requests reuse kept-alive connections with no idle limit, so one sent at that moment
met the close. A browser sends such a request again; Node doesn't. The same race hit live-window on Nov 14 and got a retry in that one
test, so it came back elsewhere. Eric, Nov 13: "fix the cause, not add a checker". So `noIdleReuse` (playwright.config.ts) gives each
Node-side request its own connection, and live-window's retry is gone. Measurements: docs/ideas/ban-test-hangup-pr.md.
