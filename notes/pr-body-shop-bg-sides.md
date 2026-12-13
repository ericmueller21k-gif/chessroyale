## Keep the shop's background in its column on a computer

Eric (Dec 13, screenshots on a computer): opening Shop & crates from Chess Town, "it's supposed to keep the left and right, like the town chat and the left thing. They just disappeared."

### Cause

The Shop, Crates and Locker backgrounds (from #1384 and the Crates tab's own) are a fixed full-window layer behind the page. Opened inside the town's middle column, that layer sat in a stacking context at z 55 and painted over the side menu and the right column. Reproduced in a 1280 × 800 window: the menu and the chat were gone under the mint gradient, on all three tabs.

### What changed

- `packages/app/src/styles.css`, desktop only (1024 px and up): the shop screen (`.screen.shop`) is the containing block and its own stacking context for the backgrounds (`.area-backdrop` on the Shop and Locker, `.crates-tab` on the Crates tab), so they fill the shop's column and nothing else. The body and front door keep their own color behind the side columns on a computer; their "transparent" rule is phone-only now.
- Phones and tablets in portrait keep the fixed full-window layer exactly as before.
- Crate rooms and the boss pick page (other `.crates-backdrop` users) are untouched.
- `docs/decisions/2026-12-13-shop-bg-sides.md` (the call and the one judgment call to review) and a line in `docs/areas/shop.md`.

### What players see

- Computer: the side menu and the chat look and work as on any other page, with the shop's gradient in the middle column only. Shop, Crates and Locker, light and dark.
- Phone and tablet: unchanged.
- Judgment call to review: on a 1920 px window the shop column is 920 px wide, so the gradient covers that column and the page color shows in the gutters on either side. Filling the whole middle track would need a bigger change.

### Checks

- Changed: `e2e/town-desktop.spec.ts`, one new test at the end: "the shop over the town (Dec 13)". It opens Shop & crates from the side menu over the town at 1280 × 800 and compares the colors of two blank points (the side menu, the right column) before and after each of the Shop, Crates and Locker tabs (tolerance 8 per channel), then checks both widths (232, 280). Result: fails on main's stylesheet (side menu off by 10 in the red channel, over tolerance); passes with this change. Full `town-desktop.spec.ts` desktop project: 10 passed.
- Not used: a tap check. The first version used `elementFromPoint` at the menu's and the column's centers, but the background has `pointer-events: none`, so it passed on main too. It is replaced by the color check.
- Removed or edited: none. No existing check changed.
- `npm run typecheck`: passes.
- Key-size sheets (shop over the town, light and dark, every key size): checked by eye; phones full-screen, computers with the side menu and chat intact. Sheets are in the director's scratch folder (`/tmp/claude-0/s/271972358500/scratchpad/shop-over-town-light.png`, `…-dark.png`), not committed.
- Not run locally, per the light lane: `e2e/shop.spec.ts` (the guard for "nothing hidden, nothing shifts" and "up is up"). CI's e2e run covers it; the stylesheet is a shared file, so the impact map lists about 18 specs for this PR.

---

🤖 Generated with [Claude Code](https://claude.com/claude-code)
