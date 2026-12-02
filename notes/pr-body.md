# Words above heads where there's room; Dash's steal flies across the board into his clock

Eric, Dec 2: Dash's and the God King's words sat over their faces on a computer "when we have space right above him", and Dash's
stolen time "disappears from the bottom ... it should go across the board and get yoinked into his clock"; "the plus 10 seconds is like
so small."

## What changed
- **One placement for every figure's words** (`packages/app/src/speech-place.ts`, through `SpeechBox`/`VoiceBubble`'s `speaker`): the
  speaker's head is read from his canvas as drawn now; the bubble stands above it (tail down) when the room up to the next panel or the
  screen's top holds it, else beside him on the roomier side (tail at his head), else narrower (words wrapped, then the 8 px font).
  Never over his head, the board's squares, the bars or the menu. Used by a boss beside the board and the God King in the dock. The
  phone's boss bar, the results screen and Dash's "Hang on" keep their own places.
- **A line keeps its place for its whole life** (Eric's Nov 15 rule), across the screens it outlives; placed again only when it stops
  fitting (his head came up into it or went 40 px further from its tail, off screen, over the board, a new size).
- **Dash's steal** leaves your clock at the clock's digit size and flies across the board into Tick's clock in the boss bar (700 ms,
  within the slap's 1130 ms moment, so the server's wait is unchanged), whole in the window. The "+10" is drawn at the clock's digit size.
- A `sayKing(text)` test hook beside `sayBoss` (test switches only).

## Player-visible
- On a computer and a tablet, a boss's and the God King's words stand above their heads with the tail pointing down at them. On a
  phone the God King's words stand beside him, as before, now with the tail level with his head.
- Dash's "−30s" is as big as your clock's digits and visibly crosses the board into his clock at the top. The "+10" is clock-sized.

## Viewports (the director's list, Dec 2)
Small phone 360 × 740, phone 390 × 844, big phone 430 × 932, tablet 1024 × 1366, laptop 1366 × 768, wide desktop 2048 × 1152. Stills
on `stills/bubbles-and-steal` (a boss line, the God King's line, Dash's steal mid-flight at each).

## Checks changed (old → new)
- `e2e/dash.spec.ts`, the Clock Slap test (phone): title "flies it to him" → "flies it across the board into his clock"; added: the
  flying time never leaves the window and lands within 6 px of Tick's clock. Guards no rule in `docs/rules/eric.md`.
- `e2e/dash.spec.ts`, new: "his words and the God King's stand by their heads (Eric, Dec 2)", phone 390 × 844 and computer 2048 × 1152:
  never over the drawn head, on screen, above the head on the computer.
- `e2e/boss-side.spec.ts`, "Hollow's darkness on a computer": "his words with him" was "their right edge is his box's right edge" →
  now "they stand across his box" (plus the existing "over him" and "clear of the menu"). The old check pinned the old CSS place. Guards
  no rule in `docs/rules/eric.md`; Eric's Nov 4 point (he was drawn at the board's corner) is unchanged.
- `packages/app/test/speech-place.test.ts`, new: the placement's choices.
- `e2e/areas.json`: `speech-place.ts` in the bosses' shared area.

## Tests run
Typecheck; the app's unit tests (all pass from the repo root); locally on both projects: `dash.spec` (slap, heads), `boss-side.spec`
(all, including Eric's Nov 4 and Nov 15 rules), `boss-result.spec`, `boss-speech.spec`, `board-layout.spec`, `desktop-board.spec` (its run before the last two fixes), and
`recluse.spec`'s "words above his head at every age" and "as he kneels"; the boss kit (`boss-kit.test.ts`, 56 passed) and `boss-smoke.spec` (21 passed). Lane: boss lane (targeted + the boss kit); the director decides.
