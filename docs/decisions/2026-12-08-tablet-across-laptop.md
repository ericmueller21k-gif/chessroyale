# A tablet held sideways shows the laptop's layout, scaled to fit (Dec 8, 2026)

Eric, Dec 7, at 1024 × 768: "look at how small the bosses are. That's just no good." He offered upright only, or a forced width that
would "reuse the same dimensions that we do for a normal laptop." The director picked the laptop's layout scaled to fit, since a web
page can't lock an iPad upright. Eric: "I don't care about buttons being smaller."

- **One place decides it:** `src/tablet-across.ts`. A touch screen with no hover, on its side, at least `BOSS_CHECK.tabletSide` on its
  short side (never a phone) and under `TABLET_ACROSS.width` (1366, the laptop key size) on its long side gets the viewport
  `width=1366`. The browser scales the page to the screen. Upright, it goes back to `width=device-width`.
- **The computer's frame asked for a mouse.** `media.ts` now lets a query that needs a computer's width and a mouse also hold on a
  touch screen on its side at least 1366 wide (a 12.9-inch iPad sideways too).
- **The tablet's shape stays:** 1024 × 768 lays out at 1366 × 1024, so the laptop's screens get more height. The town's keys stay touch,
  and its hints say "Tap".
- **The key-sizes sheet** gets it free: the "tablet across" cell's touch emulation honors the viewport. A 1180 × 820 cell wasn't added,
  since eric.md lists the sizes; its stills are in the PR.
- **No live window on the tablet (the director, Dec 8):** it stays a real mouse's (Eric, Oct 12), so Home reads `LIVE_WINDOW_MEDIA` as
  written (`useMedia(query, true)`), outside media.ts's sideways-tablet rewrite. The tablet gets the laptop's home without the bot match:
  nothing plays, nothing is fetched.
- **No live window on the tablet (the director, Dec 8):** it stays a real mouse's (Eric, Oct 12). A query that asks for `REAL_MOUSE`
  (`(any-hover: hover)`, media.ts) is left as written, and the live window's query and the wide home's CSS (from 1280 px, built with
  room for the window) ask for it, so the tablet gets the 1024 to 1279 px home: no bot match, nothing fetched, no hole where it was.
