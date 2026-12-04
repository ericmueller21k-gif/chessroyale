# fairplay.spec: one guest per page (Dec 3, 2026)

Brief H3 (Eric, Nov 13: fix the cause). The silent-pool and boss-results flakes had one cause: the spec's `myId` read /api/me right
after `goto`, racing the app's first one, so two guests were made and the test's SQL went on the wrong one. Call: export helpers'
`pageAccountId` (it waits for the session cookie) and use it, rather than add waits in the tests. The resident's "at once" is now its
first answer carrying the game (inside the server's 2.5 s hold) instead of `< 4 s` on the runner's clock, which measured the test's own
round trips. No app or server change. Other specs with a bare /api/me after `goto` are listed for the director, not swept here.
