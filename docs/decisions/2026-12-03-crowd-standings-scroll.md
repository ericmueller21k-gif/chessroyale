# The 50 v 50's standings: they scroll only when you scroll them, your row pinned on top; the move-by-move covers the window (Dec 3, 2026)

Eric, Dec 2, on a ~2000 × 1100 window: the standings list "constantly is showing the wrong height ... random jumps ... there's empty space
... it wants to shift back to the top constantly every time some new action happens ... It should only scroll how you want it to scroll";
"it should show your name above number 1, pinned there at the top. And it still says what place you're in. If you happen to be in first,
then it would show you twice." And the end screen's "Your game, move by move" showed two cut-off boards either side of its panel.

- **Why it jumped:** the computer's scoreboard column (`.tower-side`) was the scroller, and `board-foot.ts` lines the table's top up with the
  board's by padding the column, measured from the table's top on screen after every render. Scrolled, that top had moved up, so each
  render added the scroll to the padding: the list jumped back to row 1 and left empty space above it. Fix at the cause: the rows scroll
  inside the table (`.tower-scroll`, RaceTower `pin`), the column never scrolls, and the measure reads the table's laid-out top (`+ scrollTop`),
  which also fixes a raid's scoreboard, whose column still scrolls. No scroll anchoring on the list (`overflow-anchor: none`); rows keep
  their fixed height. Nothing scrolls the list but the player.
- **Your row pinned:** under the header, over row 1, outside the scroll: your real place in the list and every column; your row stays in its
  place in the list too (first place shows you twice, as Eric said). Always there: a spectator's pinned row keeps its box, empty. The phone's
  scoreboard under the board already always shows your row (`pickRows`), so it's unchanged; its full list (the sheet a tap opens) pins your
  row the same way when you're in the list shown. A raid's scoreboard and the other modes are unchanged (the director can widen it).
- **The move-by-move:** the overlay was a 640 px fixed column with nothing behind it. It now covers the whole window (`.breakdown`), its
  content the same 608 px column in the middle.
- Guards: `e2e/desktop-board.spec.ts`, "a computer's 50 v 50" (the rows' scrollTop the same every frame through three reveals, the table
  still, the pinned row's place the list's); `e2e/crowd.spec.ts`, the game-to-results test (every point of the window the panel's, at
  2000 × 1100 and 390 × 844).
