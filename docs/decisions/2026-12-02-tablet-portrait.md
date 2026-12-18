# An upright tablet works like the phone (Dec 2, 2026)

Eric, Dec 2, at the audit's tablet still (a boss battle at 1024 × 1366: the board 464 px in the top corner, the bottom 55% empty): "what's
this tablet looking thing where it's like there's so much empty space there?", then "why wouldn't we just make this be like the function
the same as mobile?" The wide desktop stays as it is ("the wide desktop is fine").

- **The rule: a touch screen held upright is never a computer.** A window that is `pointer: coarse` and `orientation: portrait` takes the
  phone's layout at any width. Picked over "taller than wide and 700 px wide" alone so computers don't change: a tall mouse window (a
  1920 × 1080 screen halved, 960 × 1080) keeps the computer's layout, as the brief asks ("phones and computers unchanged"). A tablet on its
  side (1366 × 1024) is wider than tall and keeps the computer's layout. Under 900 px every touch screen was already a phone.
- **One place, nothing to remember:** `packages/app/src/media.ts` rewrites a media query: one that needs 900 px or more of width also needs
  the window on its side or a mouse (`pointer: fine` queries are left as they are), and one that holds under that width (`max-width: 899px`,
  `1023px`) also holds on an upright touch screen. `vite.config.ts` runs it over every stylesheet's `@media` as it builds (dev and build),
  and `useMedia` and every direct `matchMedia` of a width run it too, so the source keeps its plain widths and a new rule gets it free.
- **Scaled to the width:** an upright touch screen 700 px wide and up sets `--col` to the window's width, so a game's screens (boss battles,
  the God King's moments, 50 v 50, Squads' game and votes) have the board across the window less the gutters and the dock under it. The front
  door's pages (home, the shop, the profile, the crowd lobby) keep the phone's widest column, 560 px in the middle, as their stacked phone
  pages are made for it. Squads' tiny boards keep the phone's largest size (as at 560 px), so the strip over the board stays a phone's height.
  The result screen is one column from the window's top. Its review board takes the room it has (the director, after Eric asked twice
  that day "why aren't you doing it based on the available height"): the width less the gutters or the height left under the result less
  the review's lines, whichever is smaller (508 px with Ginger, 492 with the Dragon; 380 px in the first round). The result above it takes
  the end page's gaps at 8 and 4 px there instead of 12 and 6; nothing is hidden or made smaller. The rest is the boss's figure (about 200 px),
  the coin strip and the two stacked buttons (Eric's rule, Nov 25), so the board stays under 600 px on a 1024 × 1366 tablet.
- **Measured:** the built CSS's rules that match at 360, 390 and 430 px phones, the laptop, the wide desktop, 1280 × 800, a sideways tablet and
  a 960 × 1080 mouse window are the same rules as before, to the rule. At 1024 × 1366 the board is 996 px (97% of the width, was 45%) in a
  boss battle and 50 v 50, 972 px in Squads, with nothing cut off and no scroll. At 768 × 1024 upright the board is 694 px (was 532), so
  the dock's strip is too short to stack the God King over your pawn: they stand side by side there (`e2e/boss-dock.spec.ts`).
