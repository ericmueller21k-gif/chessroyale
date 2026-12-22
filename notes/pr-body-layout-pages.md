# Layout fixes 2: the menus and the end pages

From the layout audit, on top of #1620 (merges first). Before and after, plus a sheet for each point: branch `stills/layout-pages`.

**What players see**
- **End pages:** nothing is drawn over the open options any more (19). The boss result has its gear at 900 to 1023 px wide (20).
- **Crate page:** its background stops at the side menu and the friends column (1).
- **Shop:** a pop-up dims the whole window, "Turn on chat" included.
- **Sign-in at 900 x 700:** the ways in show beside a smaller demo, without scrolling (2). The computer layout starts at 900 px (was 1024), with a
  smaller logo under 1024 px so it fits its column.
- **Boss result, upright tablet:** its board is 320 px (was 260), its title and line whole. The page scrolls, as the 1 v 1's does (11).
- **1 v 1, small phone:** "0/5" for "Placement 0/5", so short names are whole (12).
- **50 v 50 list on a computer:** the longest bot names fit (13).
- **1 v 1 queue:** a bigger puzzle board on short screens, e.g. 228 px (was 154) at 1536 x 730 (14).
- **Squads at 900 x 700:** the gear is in the corner (15).
- **50 v 50 lobby, tablet across:** the chat is whole, beside the seats (16).

**Not fixed (18):** make the window small as you walk to the tower's elevator and the climb never starts. Crossing 1024 px puts the town in
another frame (`TownPage.tsx`), so the town is built again and its walk is dropped. The fix is one frame at every width, as `GameFrame` has.

**Checks changed:** none. **Added:**
- `match-menu.spec.ts`: an end page's options have nothing over them, and one gear clear of the title (50 v 50, boss, 1 v 1; phone, 900 x 700).
- `shop.spec.ts`, "a crate page": its background runs from the side menu to the right column.
- Both fail on the code before this PR.

**Tests here:** typecheck; 33 unit tests; the new checks; the landing and `desktop-board` specs; the boss result, 1 v 1 queue,
Squads small-window and crowd-scoring tests, all green. After the last merge: typecheck, the new checks, landing and crowd-scoring.
Looked at in all nine sizes, and four in dark.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtDvbPR6yfVDkFBsc9
