# Review: any other computer window shows a real size, scaled as one piece

Branch `claude/fit-screens` at 8acf50025, against origin/main. Full lane: it sits around everything, sign-in and Checkout included. You read
and try; you change nothing on the branch. First `notes/briefs/rules-common.md`, then `docs/decisions/2026-12-30-fit-screens.md` and
`docs/areas/screen-containers.md` on the branch and `notes/pr-body-fit-screens.md`. Eric's rule: `docs/rules/eric.md`, "Only the real sizes are built".

**How it works:** a computer window that isn't near a real size loads the game in a same-origin frame of exactly a real size, scaled with CSS `zoom`.

**Prove or break, by running it (1280x600, 1280x720, 2560x1300, 3440x1440, and an ordinary 1366x768 beside them):**
1. **An ordinary window is untouched:** phones, tablets, 1366x768, 1920x1080, 900x700, each a few px either side of the limits; one page, one socket,
   one service worker, no frame. The installed app too.
2. **Everything that leaves or reloads the page:** Google sign-in, name and password, the emailed link and code, Turnstile (locally with
   Cloudflare's own test keys), sign out, sign out everywhere, Stripe Checkout there and back and Back from it, "Download my data", the update to a new version,
   a stale page's reload, the splash's "Try again", the ban screen, /admin pages, the legal pages, a friend's invite link, an opened link in a new tab.
   Which `location.`, `window.open`, `target`, `top` and `parent` in packages/app/src did the author miss? List them all and check each.
3. **Security headers:** the frame is allowed only by our own page (`frame-ancestors 'self'`), nothing was loosened, and nobody else's page can use it.
4. **Two pages where there was one:** live connections (one 1 v 1 link, not two), being away and looked-away signals (fair play), the tab hidden and shown,
   wake lock, sounds and music starting on the first tap, the title and icon, browser history (Back, Forward, a reload, Back again, many steps), keyboard, focus after a click on the
   blank, copy and paste, right-click, drag of a piece past the frame's edge, a held arrow key while the mouse leaves, full screen.
5. **Resizing:** drag slowly across the limits and between sizes during a 1 v 1, a boss battle and in the town: nothing lost, no flicker back and forth.
6. **Looks:** home, a boss battle, a 1 v 1, 50 v 50, Squads, the shop, the town, the dungeon, end pages, a crate opening: pixel art sharp, nothing cut, the blank in the page's own color
   in light and dark. Slow frames against main at 2560x1300.
7. **If something in it goes wrong** (no storage, a script that fails to load, a blocked frame): does the player still get the game?
8. `FIT_ASKED`: a deploy's build really has it off, and the test build tests the real code.

Being added by the author now: one switch in `FIT_WINDOWS` that turns it all off in one line.
**Report** by message to the director AND the author (session_01JuCWRvhCES6zHsthTgyUCq): blockers first, each with how to see it, then small ones, then what
held. Weaknesses someone could use: to the director only, by message (the repo is public). Don't wait on CI. Stay for a short delta. About an hour.
