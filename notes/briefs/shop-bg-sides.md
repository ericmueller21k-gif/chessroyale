# Brief: the shop's background covers the side menu and the chat column on a computer (Eric, Dec 13)

Model Haiku, effort `medium` (CSS; a regression with a known cause). Lane: light. Branch `claude/shop-bg-sides` from main.

## Eric's words (Dec 13, screenshots on a computer)
"when you tap shop in crates from in the town like this, it's supposed to keep the left and right, like the town chat and the left
thing. They just disappeared. That's definitely not how it used to be."

## The cause (the director's read; confirm it in a browser first)
- PR #1384 (Dec 13, `docs/decisions/2026-12-13-shop-locker-backgrounds.md`) added `.area-backdrop.crates-backdrop.crates-bg-mint|gold` to
  `packages/app/src/screens/Shop.tsx`. In `packages/app/src/styles.css` (about line 8841) `.crates-backdrop::before` (and
  `.crates-tab::before`, the Crates tab's since Dec 6) is `position: fixed; inset: 0; z-index: -1`, and
  `html body:has(.crates-backdrop)` / `.fd-root:has(...)` turn the page's own color transparent.
- When the shop opens in the town's page column (`townLayerNode` in `packages/app/src/App.tsx` about line 2727) or from the side menu
  (`packages/app/src/components/PageLayer.tsx:151`), a stacking context around the shop puts that full-window layer on top of the side
  menu and the right column (town chat), so on a computer they look gone. The Crates tab (`.crates-tab::before`) almost certainly does
  the same: fix both.

## The fix
- On a computer (the desktop layout with the side menu and right column), the Shop, Crates and Locker backgrounds paint only the shop's
  own column (the page area between the side menu and the right column), never over them. The side menu and the right column look and
  work exactly as they do on any other page. On a phone (one column, full screen) the background still fills the window as today.
- Least code: e.g. give the shop's column `position: relative`/`isolation` and make the `::before` `absolute` there, or confine it with
  the layout's own column box. Don't move or resize anything else (nothing shifts).
- Check every place the shop opens: from the town (Shop & crates in the town bar), from the side menu outside the town, from home, and
  each tab (Shop, Crates, Locker), light and dark mode.

## Checks
1. `node scripts/impact.mjs packages/app/src/styles.css packages/app/src/screens/Shop.tsx` first; read what it names.
2. Reproduce first: a computer-size window (1280 × 800 or larger), open Chess Town, tap Shop & crates: the side menu and chat are hidden.
3. One focused check in an existing desktop e2e spec (e2e/town-desktop.spec.ts or e2e/home-layout.spec.ts, wherever the shop over the
   town is already opened): with the Shop tab and the Crates tab open over the town at 1280 × 800, the side menu (`aside` / its nav) and
   the right column are visible and `elementFromPoint` at their centers hits them, not the backdrop.
4. The key-sizes sheet for the shop opened over the town (`node scripts/key-sizes.mjs <out.png> <path>`, or a scene): check each cell by
   eye, phones still full-screen backgrounds.
5. `npm run typecheck`; run only the spec you changed (under the shared e2e lock).
6. Commit (end with only the Claude-Session line), push. Write `notes/pr-body-shop-bg-sides.md` on claude/director-notes (what changed,
   what players see, changed checks old → new, the sheet path), push, report with send_message to the director. Don't open a PR.
Standing rules: American English; never force-push; no secrets.
