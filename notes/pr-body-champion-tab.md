## The shop's Champions tab: everyone on display, the odds and a preview

**Lane: targeted** (screens; no coins, no server). Branch `claude/champion-tab`, built on `claude/gallant-hamilton-laoi45` (the champions' base) at
`f9a9a33ab`, which holds main at `c9292c56b`: it lands with or after that base. Decision note: `docs/decisions/2026-12-21-champion-tab.md`.

**What players see**
- The shop has a fourth tab: Shop, Crates, **Champions**, Locker. It says "Loading champions" until every figure is drawn, with no time cap.
- Across the top: "One random champion", "in a random color", the price (500 coins, a placeholder), a small blue "Show odds", and the buy
  button greyed, "Buying opens soon".
- "Show odds": each champion's chance and each color's, worked out from the lists, and "If you already have that champion in that color, it rolls
  again until you get one you don't have."
- Every champion but the God King stands over his name in his primary colors, and one at a time does a move that never covers a name. Two a row on a
  phone, four from 600 px. A new champion shows up from his rows alone.
- A tap opens his preview, with sounds: "Strike", "Play a move", "Last Stand", "Take the blows", "Fall", "Get up", and "Swap colors". A tap on another
  move cuts to it. Back or a tap outside closes it in one step.

**Shared code touched:** `sound.ts` has `playChampion(id, name)`, which `playKing` now calls; `PageLoading` takes an optional line; `ShopPop` is
exported; `SHOP.champions.price` is new in settings.

**Checks changed (old → new):** none changed or removed. New: `packages/app/test/champion-tab.test.ts`, `e2e/champion-tab.spec.ts` and one `@perf` test in
`e2e/perf.spec.ts`. `e2e/areas.json` has a Champions tab area, and the shop's and the God King's areas run the new spec too.

**Run here, after merging the base:** typecheck in every package; 8 unit test files (106 passed, 4 skipped); the build; every new file placed in `e2e/areas.json`;
the new e2e spec on phone and desktop. `@perf` on a phone at normal CPU speed with eight champions (six stand-ins): the display's p95 16.7 ms, no frame over
20 ms; the preview's p95 16.7 ms, 1 of 954 over 20 ms (33 ms). Before the merge: five shop and town specs on the tabs, backgrounds and widths, and the Back spec.
With the odds open, the tab left or reduced motion on, the tab drew nothing over 1.5 to 6 seconds.

**Every key size:** `sizes-tab.png`, `sizes-moves.png`, `sizes-odds.png` and `sizes-preview.png` on `stills/champion-tab`, each cell looked at, with eight champions and
twelve colors (stand-ins, not in the code). The odds fit with no scrolling. Light and dark alternate by size, so no size was seen in both.

**Not checked:** the sounds by ear (only that the right ones play), a hidden page, and the preview's sizes again after the merge.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsdtTh1L9ta3vrBeAg
