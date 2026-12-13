## The sizes page and scenes: every screen at every key size, on demand (Eric, Dec 13)

Eric asked for "an intermediary step that allows us to see every different screen size that we're offering for each different possible thing on a moment's notice… with less tokens and usage… on an admin URL."

### What changed
- **Scenes (`?scene=<id>`)** open one screen straight from its address, with no game played, no server writes, and no real wallet, account or rank touched. There is one list, `packages/app/src/scenes.ts`. It covers home, the shop, the locker, Boss Battle's pick, your profile, the Handbook, the 1 v 1's vote result and countdown, and every end page: 1 v 1 win and loss, boss win and loss, raid, a Battle Tower floor, 50 v 50 ranked and unranked, and Squads. Path scenes go to the page's own address. Drawn scenes (`scene-views.tsx`) reuse the screens' own components with made-up props and are a test switch like `debug`. `&theme=light|dark` sets the theme.
- **`/sizes`** is admins only and linked from Settings → Testing ("Screen sizes ›"). It has a scene picker, a box for any address, a Light/Dark switch and a zoom setting. It shows all eight KEY_SIZES side by side as live frames at their true size, scaled down and labeled "phone · 390 × 844". Anyone else sees "This page is for admins only."
- **`?device=touch`** works only in /sizes frames. It answers every pointer and hover media query (the stylesheets' rules and `matchMedia`) as a touch screen would, and `&screen=WxH` gives the device's screen size. That way the phone layout and the sideways tablet's laptop frame (`tablet-across.ts`) show exactly as on the device. The sideways tablet's frame is 1366 × 1025, scaled into a 1024 × 768 cell.
- **KEY_SIZES** moved to `packages/app/src/sizes/key-sizes.json`. `scripts/key-sizes.mjs` and the page both import it, so there is no second copy.
- **`scripts/key-sizes.mjs --scene <id> [--theme light|dark]`** makes a helper's sheet in one command, with no steps. Its pages start past the first-time walkthrough.
- Docs: ops.md (the test switches list, the code table, tools), CLAUDE.md's "Every key size" line, eric.md's note on where the list lives (no rule changed), and `docs/decisions/2026-12-13-sizes-page.md`.

### Player-visible changes
None for players. Admins get the Settings → Testing row and `/sizes`.

### Checks
- New unit test `packages/app/test/scenes.test.ts`: every id is unique, each scene opens (a path scene's address is its page; a drawn scene's drawing exists), path-scene addresses, frame sizes, and the touch rewrite.
- New e2e test `e2e/sizes.spec.ts` (area added to `e2e/areas.json`): /sizes is refused to a non-admin; an admin's eight labeled frames (touch frames, the tablet-across frame, theme); boss-win, duel-countdown and home scenes with no page errors.
- `autochess-hit.test.ts` now imports KEY_SIZES instead of reading the script's text with a regex. The sizes it checks are the same.
- No guard test was changed or removed.
- Targeted lane. Locally: typecheck, the unit tests above plus theme.test.ts, and `e2e/sizes.spec.ts` (5 passed, 1 skipped on phone by design).

### Stills (branch `stills/sizes-page`)
- `sizes-page-laptop-light.png`: the page on a laptop, light.
- `boss-win-light.png`, `duel-countdown-dark.png`: `node scripts/key-sizes.mjs --scene …` sheets.

### Notes for the director
- A scene's only request is the app's own account load (`POST /api/me?settle=1`, the same as opening the app).
- `?device=touch` must apply before the account is known, so it's gated by being framed by `/sizes` (same site), not by the test switches. It only changes that frame's own layout.
- The 50 v 50 ranked scene's rank and the Squads rank come from `xp.ts`'s new `sceneGame(match, xp, rank)`. It seeds the answers the result screens would otherwise ask the server for.
