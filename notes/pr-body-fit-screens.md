# Any other computer window shows a real size, scaled as one piece

Branch `claude/fit-screens`. Eric's rule of Dec 29 (only the real sizes are built), built from the proof he said yes to on Dec 30.

**What a player sees**
- A computer window that isn't near the laptop, the desktop or the small window shows one of those, scaled whole, with blank in the page's own color around it. Phones, tablets and ordinary windows open exactly as before.
- On the laptop's layout: a battle's side menu is 6 px tighter (Settings was cut at 1366 x 650); "LVL" on the boss bar is 11 px (was 10); the 1 v 1's pops are 10 px (were 8). The letters are a commit of their own (1e59debca).

**How.** `packages/app/src/fit/`: the page loads the game in a same-origin frame of exactly the real size and scales it with CSS `zoom` (a transform where a browser doesn't pass that on). The page keeps the address, history and focus. Limits: `FIT_WINDOWS` in settings.ts. Code that leaves or reloads the page uses `pageLocation()`. `FIT_WINDOWS.on: false` turns it all off in one line; `fit.spec.ts` then skips itself.

**Measured** (against main, 10 loads each)
- Home drawn, first visit: ordinary window 336 ms (main 341); fitted 414 ms (main 333). Slowed 4 times: 862 (864); fitted 1,130 (863). Later visits: the same, within 16 ms.
- Town and dungeon at 2560 x 1300 and 3440 x 1440: canvases are one pixel per screen pixel, and faster than today (town 6.0 to 7.5 and 3.7 to 6.2 fps on this container's software GPU).
- Key sizes against main: home the same at all 8; a battle and the 1 v 1 differ only in the places above.

**Browsers.** `e2e/fit.spec.ts` and pictures ran in Safari's engine and Firefox through a temporary workflow, now removed; that run was before the merge and the review's points. Boss battle by click and drag, which windows get the frame, the install offer, focus and all 30 pictures pass in both. Two of its tests fail there on today's plain page too: Firefox goes back to the Handbook after a reload and keeps no solo battle to resume; Safari's test engine crashes on a reload after Back. That engine also refuses the test's sign-in cookie on http://localhost; with it let in, Resume and Stripe work.

**After review**
- A light window no longer goes dark for 0.1 to 0.3 s as it loads.
- A browser that refuses the frame (a blocker, say) opens the game without one for that tab: right away where the browser says so, else by Try again.
- The game's script failing in the frame shows one loading line, not two.
- The board fills its box in a fitted window (it was up to 8 px short at the right and bottom): it's sized as at the real size, then scaled with the rest. Squares differ by about one screen pixel at some scales, with no lines between them. Pictures: `stills/fit-screens`, `board/`.
- Our screenshot and measuring scripts use real sizes (1366 x 768 for 1280 x 800 and 1360 x 948).

**Known limits**
- The browser's zoom works in a fitted window, and is remembered in that tab only. One already on when a new tab opens is taken for the window's size.
- An ordinary window dragged or zoomed past the limits is fitted when it next loads.
- The champion's speech stays 9 px (7 px as shown at 1280 x 600): at 10, some lines need another row.

**Changed checks (old → new):** none. New: `e2e/fit.spec.ts` (16 tests), `packages/app/test/fit-size.test.ts`. The e2e's build frames a window only where a test asks (`FIT_ASKED`), so every other spec runs as it did.

Lane: full (`full-e2e`; it touches sign-in's and Checkout's ways out of the page). Pictures: branch `stills/fit-screens`, `stills/final/` for Eric. Decision note: `docs/decisions/2026-12-30-fit-screens.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvhCES6zHsthTgyUCq
