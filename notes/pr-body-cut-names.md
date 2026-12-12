Title: The 50 v 50 cut's names: a pile, then one slash (from the approved mockup)

**What changed (Eric, Dec 12: "The cut is slick yea, good to go").** The cut screen's names were small white chips. They're now built as the mockup showed (`CutPile` in `screens/Crowd.tsx`, timing `CUT_NAMES` / `cutTimeline` in settings.ts):
- The gavel taps.
- The pawns going out fade one by one, each name dropping onto a pile of slabs (yours gold) with a click.
- The gavel taps again.
- One slash cuts every name: red text, one damage pulse, the halves fall away and fade.
- 32 out is gone by about 6.1 s, inside the 10 s break. Who goes out, and when, is unchanged.

**Player-visible**
- The verdict's line and the pile's room are fixed from the first frame, so nothing moves.
- Short screens (360 × 640, 900 × 700, 1366 × 768): the pawn grid gets smaller so a 32-name pile keeps nine readable rows of four.
- Out: the same view, with the pile right under "You're out: Nth of 100" (seven rows of five; the grid is smaller, down to 140 px). It stays on screen at every size. Screens shorter than 844 px scroll as much as before.
- Names no longer open profiles (their halves fall over what's below). Reduced motion: each step's end state at its moment.
- The timing and sounds run on the CSS animations' own clock.
- No new text. The mockup page stays off `main`.

**Changed checks (old → new)**: `e2e/crowd.spec.ts` "narrow phones: … the cut lists whole rows of names" → "… the cut piles every name out in whole rows, then slashes them, moving nothing" (not a guard in eric.md).
- Removed: `.cut-out` chips whole in their box, the last chip "+N", chips struck through, at least 5 chips.
- Added:
  - one slab per name out, with the cut's names;
  - each slab whole inside the pile's box and at least 60 px wide;
  - no two rows overlapping;
  - every name hidden after the slash;
  - the grid, the verdict and the pile's layout boxes the same from the first moment through the slash.
- Unchanged: "online, once you're out…" (its doomed → cut-now pawns and the still-in box and foot staying put pass as they were).

**Tests**
- Typecheck green; core unit tests 586/586.
- The changed crowd test passes locally (phone).
- Stills and videos: `stills/cut-names`
  - key-size sheets of the stacked and the slash moments at 1, 10 and 32 out, through and out (all 8 sizes looked at);
  - online at phone and laptop;
  - `cut-names-phone.mp4` (390 × 844) and `cut-names-computer.mp4` (1280 × 800).

**Lane**: targeted (CI runs the crowd area and the stylesheet's specs: 28 by `e2e/ci-select.mjs`). Decision note: `docs/decisions/2026-12-12-cut-names.md`; area page: `docs/areas/crowd.md`, "The cut".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvQ3rJqSoKGutw2wLp
