# Hollow is whole on the screen during Lights Out, and his words stay on a sideways tablet's page

Branch `claude/hollow-lights-out`. Findings 92 and 90 of the layout audit.

**What players see**
- On a computer and a sideways tablet, Hollow plays Lights Out where he stands beside the board, as every other boss casts there. Before, he
  stood above the board with his head past the window's top (81 px on Eric's laptop, 174 px at 1920 x 1080). He no longer drops in or leaps off there.
- On an upright tablet he still stands above the board, now at the size he has in his bar. Before, his head was 30 px past the top.
- Every speech box in a match stays inside the page: under a sideways tablet's black bar, and under any strip across the top (`--banner-h`:
  the maintenance banner, the 1 v 1 search bar, the tutorials' Skip bar to come). Hollow's box was up to 100 px under the black bar.
- On wide screens, Hollow's longest "Find my…" line gets wider before it would come down over the board. At 1920 x 1080 it reached 27 px over a8.
- Phones look the same as before, unless a strip is showing.

**Changed checks (old → new)**
- `packages/app/test/hollow.test.ts`, "stands him above the board": his feet on the middle of the board's top edge, from numbers at 36% → the
  same place, from the new styles, plus a width never over his bar's size.
- New in `e2e/hollow.spec.ts` (nothing already there changed; the file guards an Eric rule): one test for both findings, with separate checks
  for the figure and the words, at 768 x 1024, 1024 x 768, 1536 x 730, and 1920 x 1080 with a strip. It fails on main for both findings, and
  the strip case fails without that fix.

**Results**
- Local, before merging main: Hollow, side figure and speech specs 49 passed, 14 skipped; units 50 passed; typecheck clean.
- Light: solo, raid, tower and two bosses at nine sizes. Dark: solo and two bosses. Nothing past the page's edge (looked at before the strip
  commit). The tutorial's longest line at nine sizes, in a scratch merge: clear of its bar and of the square to tap.
- Stills: branch `stills/hollow-lights-out`, commit `ea58e20b7`.

Lane: targeted. Note: `docs/decisions/2026-12-23-hollow-lights-out-place.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu48GAH4eKCGWHwUvr
