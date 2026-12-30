Title: The locker is the Inventory, with its own row in the left menu

**What players see**
- "Locker" is "Inventory" everywhere a person reads it: the shop's tab, "Open inventory", "▶ Go to your inventory", the 1 v 1 search's button, crates, trades, etchings, tutorials, server messages, the Handbook and the legal pages, in all six languages (Inventar, Inventario, Inventaire, Inventário, Инвентарь).
- The left menu (computers, a sideways tablet) has an Inventory row under Shop & crates, with a backpack icon. It opens the shop's page on that tab, over the town too, and is lit there; Shop & crates is lit on the other three tabs.
- Windows up to 750 px high have 40 px menu rows (home did up to 700 px; a game had 48 px at every height), so all twelve rows fit down to 650 px high.
- The etching mark sits at the left of the item's picture, so the purity is whole ("90.6%"). In a trade it's at the card's top right.
- A trade's last warning says the items "move to their new owners" (it was "their new lockers").
- On a phone, the shop's four tabs share the row a little differently, so "Inventory" has room.

Code, keys, `/api/locker/*` and stored data keep the old name. Decision: `docs/decisions/2026-12-30-inventory.md`.

**Changed checks (old → new), Eric's own order**
- "Locker" → "Inventory", the word only: board-colors, champion-capsule, champion-shop, front-door, home-card, home-layout, long-play, profile, ranked-1v1, ranked-1v1-browse, shop, town-afk, town-desktop, trades, tutorial-crates, welcome-chest, welcome-crate, `scripts/screen-stills`.
- "Open locker" → "Open inventory": home-layout, landing, profile, public-profile (and its "never shows" pattern, `locker` → `inventory`).
- "▶ Go to your locker" and "Let me show you around your locker." → "your inventory": tutorial-crates, welcome-chest.
- The menu's list of rows, 11 → 12 with Inventory after Shop & crates: home-layout, desktop-board.
- town-desktop's blank point in the side menu, (116, 650) → (116, 702): Profile's row is at 650 now.

**New checks**
- home-layout: the row, which row is lit, moving between the two, Back, over the town; every row whole in six languages at seven window sizes, and in a game.
- shop: the etching mark is clear of every word and number on its tile, at the 8 key sizes in English and German, and in a trade.

**Tests:** all on `9e3c8a71c` (on main as it was before #1940 and #1937; it merges cleanly with both, but wasn't run with them).
- Typecheck passes. Unit tests of app, core and server: 10,310 passed, 4 skipped, 0 failed.
- e2e, desktop-board on the computer project: 23 passed. The whole of front-door, both projects: 20 passed. Named tests from home-layout, front-door, home-card, profile, welcome-chest, tutorial-crates, champion-capsule, landing, town-desktop, ranked-1v1-browse, handbook, trades and scoresheets: 89 passed, 14 skipped, 0 failed. The new etching-mark check passed on the phone project.
- Not run here, so CI is their first run: the languages specs, and the rest of the shop and crates specs. This PR's run covers every spec.

Lane: targeted. Sheets (home, Inventory, 1 v 1 search; light and dark): branch `stills/inventory`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsZLs98qcVkFCySL4S
