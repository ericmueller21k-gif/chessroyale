# Speech bubbles above heads, and Dash's steal seen whole (Dec 2, 2026)

Eric, Dec 2, on a computer (about 2000 × 1100, Dash from the town): Dash's words and the God King's sat over their faces "when we have
space right above him ... we should be measuring the space and using the space we have above these guys when they talk." And Dash's
steal: "When he pulls the timer in, it disappears from the bottom ... it should go across the board and get yoinked into his clock so
you can see that he's stealing your time. And also ... the plus 10 seconds is like so small. We should make it the size of the actual
... seconds."

What changed:
- **One placement for every figure's words** (`packages/app/src/speech-place.ts`, used by `SpeechBox` through `VoiceBubble`'s
  `speaker`). It reads the speaker's head from his canvas as drawn now (the top of his pixels, the top 30% of him), measures the room
  above it up to the next panel (the board, the bars, the dock's row, the top tools, the side panels and your pawn) or the screen's top,
  and stands the bubble there with its tail pointing down. Without that room it goes beside him on the side with more room, level with
  his head and its tail pointing at him. It never covers his head, the board's squares, the bars or the menu, and it may cover the
  moves panel only when it stands beside him. When neither fits at its own width it narrows a step at a time (its words wrapped, at
  least 96 px), then tries the speech font's smaller 8 px step, and only then keeps its CSS place. On a 1024 px tablet Dash stands in a
  92 px sliver between the menu and the board, and his words now go above him there instead of over the board.
- **A line keeps its place for its whole life** (Eric's Nov 15 rule), carried by its key across the screens it outlives: a new screen's
  box takes the place before its first paint, even before his figure has drawn. It's placed again only when that place stops fitting:
  his head has come up into it (Dash's slap straightens him up after his line starts), his head has gone more than 40 px further from
  its tail than it was placed (the Hidden Boss kneeling as he's beaten), it would be off the screen or over the board or the bars, or
  its words or font changed its size. Checked every 100 ms and on a resize.
- **Who uses it:** a boss beside the board (`BossCharacter` place `side`) and the God King in the dock, on phones and computers. The
  phone's boss bar keeps its in-bar bubble, which is already the "beside" case since there's no room above him there. The results
  screen keeps its own centered bubble (Eric, Nov 7 and 9), and Dash's "Hang on" on the board's middle keeps its own place.
- **Dash's steal** leaves your clock at the clock's own digit size, rises a beat, then flies across the board and lands in his clock
  (Tick's, in the boss bar) over 700 ms instead of 420 ms. It used to land at his chest, which on a computer is by the board's bottom
  corner. Both ends are kept far enough in that the whole chip stays in the window. The "+10" of an increment is drawn at the clock's
  digit size too (`--plus-size`, from the clock's number).

Calls made:
- Viewports (the director, Dec 2, correcting the brief's phone landscape, since phones are portrait only): 360 × 740, 390 × 844,
  430 × 932, 1024 × 1366, 1366 × 768 and 2048 × 1152.
- Tick's tally ("−0:30" under him in the boss bar) keeps its size: its slot is fixed, and Eric's words were about the "+10" next to
  your clock. A bigger tally would move the bar's contents.
- The flight's 700 ms fits inside the slap's 1130 ms moment, so the server's wait for it is unchanged.

Tests: `packages/app/test/speech-place.test.ts` (the placement); `e2e/dash.spec.ts`: the slap's flight never leaves the window and lands
in his clock, and "his words and the God King's stand by their heads" (phone 390 × 844, computer 2048 × 1152).
