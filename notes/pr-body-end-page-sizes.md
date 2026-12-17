# End page sizes: tall windows, half-screen windows, the coin strip's words, the quest goal

Fixes F01, F05, F11 and F18 from the ranked 1 v 1 playtest (Dec 17), and the Crowd playtest's 8 px "No coins" line. F16 is left as Eric's Dec 13 call.

## What changed for players
- **F01, computer windows taller than their board is wide** (960 × 1080, 1080 × 1920, 1280 × 1024, 1100 × 1000, 1024 × 900): Play again,
  Home and Download PGN are whole and clickable, and the coin strip's "+27", "COINS" and "PLAY TODAY" no longer overlap. The panel's
  zoom is never more than its column's width over 340 px, and its scale is never more than the column's own height holds with the quest
  rows shown (`.dv-side` is a size container; `--dv-k`, `--es-fit`, `--es-wide` in styles.css). Laptop, 1920 × 1080 and 2560 × 1440 are unchanged.
- **F05, the phone layout at 600–750 px wide** (683 × 768, 673 × 841, 700 × 900, 1400 × 520): the review board is never wider than its
  column, so there is no sideways scroll and Next move is on screen.
- **F11, tiny text**: the coin strip's day total and parts went from 7 px to 9 px on every end page (on a laptop 6.4 → 8.3 px on screen;
  the pixel type's capitals fill its size). On a computer the strip has three rows, as on a phone (66 design px). The quest pictures,
  the count, the scoresheets line and the links row now scale with the column, so the pictures no longer touch their text at 900 × 700.
- **The Crowd playtest's "No coins: …" line** (every end page's greyed coin strip): 8 → 10 px, split into two even lines when long; the
  longest ("No coins: today's 300 play coins are earned.", with its (i)) stays inside the strip at every key size.
- **F18**: the quest bar is 40 px (was 56) and its gaps are 6 (were 8), so goals show whole ("Complete 10 games") on phones and the tablet.
- Measured at the 8 key sizes and 12 in-between windows, with 0, 2 and 4 quest rows plus the scoresheets line: nothing runs past the
  column's foot, no goal is cut, every button is reachable, and there is no sideways scroll.
- Call: four quests plus the scoresheets line at 900 × 700 scale to 0.55 (the old floor was 0.6), so nothing is cut.

## Checks
- Added: `e2e/ranked-tiers.spec.ts`, "the end page fits its window" (computer). At 960 × 1080, Play again, Home and Download PGN
  are inside the column and hit at their middle, and the coin strip's words are apart. At 683 × 768 there is no sideways scroll and
  Next move is inside the window. It fails on main (all three buttons cut off) and passes here (2 of 2 locally).
- No check was changed or removed, and no guard of docs/rules/eric.md was touched. Typecheck is green.

## Stills
Branch `claude/end-page-sizes-stills`, `stills/`: the key-size sheet before and after, 960 × 1080 and 683 × 768 before and after,
4 quest rows at 390 × 844 and 900 × 700, the coin strip with three parts and a boost, and the No coins line.

Lane: light/targeted (CSS and one e2e check). `end-screen.css` is a shared foundation, so the PR runs the whole e2e suite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsC4xBtPpoN6VzF8LZ
