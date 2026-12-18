# Auto Chess's first load: one shared wait in the specs, and no wait on the sign-in options for a plain address

Dec 2, 2026. Main c6e216d9 (run 46812758307): `autochess-board.spec.ts:559` [phone] failed once on an empty page (`.ac-root` missing after 5 s) and passed on its retry in 1.5 s.

- The cause: the screen's first draw waits on two answers from our server, its own chunk and `/api/auth/config` (whether the address's test switches apply). On a busy CI shard one took over expect's default 5 s. Every Auto Chess spec opened the page with a bare `goto` and that 5 s.
- The fix in the specs: `openAutoChess(page, url)` opens the page and waits for the screen up to `FRONT_DOOR.accountTimeoutMs` (20 s). That is the app's own limit for that request, after which it draws anyway. All 72 Auto Chess opens use it.
- The fix in the app: an address with no query (every player's) has no switch to read, so it no longer waits on the sign-in options. It used to show a blank screen until they came.

- **One exception** (the director, after the PR's CI): the pawns' hop test pauses the page's clock before the page loads, so the screen can't
  come up until its own loop steps the clock; it keeps a bare `page.goto` and that loop waits for the buy step.
