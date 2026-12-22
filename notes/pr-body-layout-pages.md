# Layout fixes 2: the menus and the end pages

From the layout audit. Before and after, plus a sheet for each point: branch `stills/layout-pages`.

**What players see**
- **End pages:** nothing is drawn over the open options any more (19). The boss result has its gear at 900 to 1023 px wide (20).
- **Crate page:** its background stops at the side menu and the friends column (1). **Shop:** a pop-up dims the whole window, "Turn on chat" included.
- **Sign-in at 900 x 700:** the ways in show beside a smaller demo, without scrolling (2). The computer layout starts at 900 px (was 1024), with a
  smaller logo under 1024 px so it fits its column.
- **Boss result, upright tablet:** its board is 320 px (was 260), its title and line whole. The page scrolls, as the 1 v 1's does (11).
- **1 v 1, small phone:** "0/5" for "Placement 0/5", so short names are whole (12). **50 v 50 list on a computer:** the longest bot names fit (13).
- **1 v 1 queue:** a bigger puzzle board on short screens, e.g. 228 px (was 154) at 1536 x 730 (14). **Squads at 900 x 700:** the gear is in the corner (15).
- **50 v 50 lobby, tablet across and windows 1024 to 1279 px wide:** the chat is whole, beside smaller seats (16). The chat's words are whole.
- **Raid end page on a computer:** Home is whole at every size (it ran 22 to 32 px past the window), with a tighter list and slightly
  smaller text (31). An online raid's Play again and Home are above its chat at every size; both were off the window under it.
- **Squads end page:** the gear at the top right wherever there is no side menu (32).
- **Small words:** a Welcome Crate's "Possible rides" is readable in light (44). On phones a profile's friend button (45) and "No event this
  week" (46) keep to one line. The Events page with no event coming says "No events right now. Check back soon.", with Back (47).

**Not fixed (18):** make the window small as you walk to the tower's elevator and the climb never starts. Crossing 1024 px puts the town in
another frame (`TownPage.tsx`), so the town is built again and its walk is dropped. The fix is one frame at every width, as `GameFrame` has.

**Checks changed:** `home-layout.spec.ts`, "PLAY fills the queue in place", at 1024 px: the chat under Exit → left of the seats, over Exit. **Added:**
- `match-menu.spec.ts`: an end page's options have nothing over them, and one gear clear of the title (four end pages; phone, 900 x 700).
- `shop.spec.ts`, "a crate page": its background runs from the side menu to the right column.
- `home-layout.spec.ts`: both lobbies' widths on a tablet across; the chat beside the seats at 1024 to 1279 px. `boss-result.spec.ts`: a raid's Home whole at six computer sizes, chat or not.
- `shop`, `friends` and `events` specs: one each for 44, 45, and 46 with 47.
- Each fails without its fix, but for two parts measured before and after instead: the online raid's Home, and the lobby chat's place at 1024 to 1279 px.

**Tests here:** after merging main (`35afa888`): typecheck, the app's 4,395 unit tests and every check named above, all green. Before that merge:
the landing and `desktop-board` specs, the 50 v 50 party, 1 v 1 queue, Squads small-window, crowd-scoring, `sizes` and `formats` tests.
Every point looked at in all nine sizes, some also in dark. A two-player online raid played to its end page. The full suite has not run.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtDvbPR6yfVDkFBsc9
