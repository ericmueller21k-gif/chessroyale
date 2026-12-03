# Brief: the Weekly Cup's (#1187) e2e failures

Model Opus, effort high (layout and screens with logic). Work on `claude/weekly-tournament` itself (pull first; a delta review is
reading it, read-only). Push at each real step; don't open PRs or wait on CI. Read CLAUDE.md, docs/rules/eric.md, .claude/LESSONS.md,
docs/areas/events.md and front-door's page. Run 47046997589 (full-e2e) failed on these, all from the new **Events** item in the
computer's side menu (11 items where there were 10):
1. `e2e/desktop-board.spec.ts:856` (desktop): the game screens' side menu, 1280 x 800: 11 items, the spec's list has 10.
2. `e2e/home-layout.spec.ts:783` (desktop): the side menu's labels, "Events" between Ladder and Daily Quests.
3. `e2e/home-layout.spec.ts:91` (desktop, 1024 wide): Boss Battle and Auto chess must each be half of Chess Town's width (with a
   10 px gap); off by 155 px. A real layout change: find what moved them and fix the layout, not the check.
4. `e2e/autochess-board.spec.ts:59` and `:991` (desktop, 1280 x 600): the Auto chess screen scrolls down; most likely the 11-item
   menu is taller than the window. Nothing may scroll: the menu must fit (its own rules for short windows: icons, tighter rows,
   whatever the side menu already does elsewhere), never the screen growing.
Not this PR's: `crowd-scoring.spec.ts:98` (main's; #1185 fixes it).
First decide where Events belongs: the side menu's order and every place that lists its items (phone top bar too). Updating a spec's
item list to add Events is fine; changing what a check measures is an Eric guard-test change (docs/rules/eric.md): don't, and list any
check you changed old -> new. Run these specs locally on both projects (under the shared e2e lock), plus the events spec. One still
per platform of the home screen at 1024 and the Auto chess screen at 1280 x 600, on branch `stills/weekly-cup` (not the PR branch).
Append a short "E2E fixes" section to `notes/pr-body-weekly-cup-fixes.md` on `claude/director-notes`. Report in 5 lines.
