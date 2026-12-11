# The tests' own requests never reuse an idle connection (Dec 11, 2026)

Main went red when the ban guard's `localSql` (fairplay:74) got "socket hang up". Not the game: the ban gate skips the e2e route and
every request gets an answer. The local server (workerd) closes a connection idle for 5 s (measured: 5,000 ms, no header saying so);
Playwright's Node-side requests share one kept-alive pool with no idle limit, so one sent at that moment met the close. Chromium sends
such a request again (0 of 42 failed at the same gaps); Node doesn't (1 of 31). The same cause hit live-window on Nov 14 and got a retry
in that one test, so it came back elsewhere. Now `noIdleReuse` (playwright.config.ts) gives each Node-side request its own connection
(0 of 63; 0 reused of 20), and live-window's retry is gone. Eric, Nov 13: "fix the cause, not add a checker".
