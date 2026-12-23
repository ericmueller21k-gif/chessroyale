# Hollow is whole on the screen during Lights Out, and his words stay on a sideways tablet's page

Branch `claude/hollow-lights-out`. Findings 92 and 90 of the layout audit.

**What players see**
- On a computer and a sideways tablet, Hollow plays Lights Out where he stands beside the board, as every other boss casts there. Before, he
  stood above the board with his head past the window's top (81 px on Eric's laptop, 174 px at 1920 x 1080). He no longer drops in or leaps off there.
- On an upright tablet he still stands above the board, now at the size he has in his bar. Before, his head was 30 px past the top.
- On a sideways tablet, every speech box in a match stays between the black bars. His "Find my…" box was up to 100 px under the top one.
- Phones look the same as before.

**Changed checks (old → new)**
- `packages/app/test/hollow.test.ts`, "stands him above the board": his feet on the middle of the board's top edge, from numbers at 36% → the
  same place, from the new styles, plus a width never over his bar's size.
- New in `e2e/hollow.spec.ts` (lines added only; the file guards an Eric rule): one test for both findings, with separate checks for the
  figure and the words, at 768 x 1024, 1024 x 768 and 1536 x 730. On main it fails for both.

**Results**
- Local e2e on this commit: 7 passed, 3 skipped (they belong to the other project). Units 50 passed; app and e2e typecheck clean.
- Light: solo, raid, tower and two bosses at nine sizes. Dark: solo and two bosses at nine sizes. Nothing past the page's edge.
- Every boss's longest line fits on a sideways tablet.
- Stills: branch `stills/hollow-lights-out`, commit `6754c8060`.

Lane: targeted. Note: `docs/decisions/2026-12-23-hollow-lights-out-place.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu48GAH4eKCGWHwUvr
