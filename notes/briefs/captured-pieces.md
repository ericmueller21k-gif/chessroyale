# Captured pieces, and Focus mode's new layout

Read `notes/briefs/rules-common.md` first. Pictures (the director's mockups, sent to Eric Dec 30): `notes/briefs/pics/focus-captures-phone.png`, `focus-captures-computer.png`
(drawn by `pics/focus-mock.cjs` over the real scene). Eric's words, Dec 30:
- "putting like a surrender flag icon at the top … if you press that flag, it could say offer draw or resign … I still don't like having those big buttons at the bottom"
- "there's nowhere to see which pieces have been captured in a game … to the left of both of the clocks … just a single piece … if you tap on it … it animates quickly a nice
  little bubble … that shows all the captured pieces laid out. So even if there was like 5 pawns you captured, it would show like 5 separate pawns … tap away from it"
- "put it in like toss it in one of the tutorials as a quick little talking point. After you capture a piece, it can just point you to this."
- "a running list that builds … not in a separate container that's a colored one. It would actually just cleanly sit with the background"

## Branch and order
`claude/captured-pieces`, from `claude/1v1-feel-2` (its looking back is used by the move list). Merge `claude/board-per-color` in only once it's on main. No PR until 1v1-feel and feel-2 are on main.

## Part 1: Focus mode's 1 v 1 (every key size, light and dark)
- Top: a flag beside the gear, the gear's size. Pressed: a small menu, "Offer a draw" and "Resign" ("Leave" before the first moves, as today); greyed when they don't apply.
  Resign asks as today. The gear's own Resign row goes from Focus mode (the flag has it).
- No "Your move" line, no draw or resign buttons. Whose turn it is: the running clock's dark box, as today.
- The move list: phone, from under your line to the bottom; computer, the right column. No box, no heading, on the page's own background. Whole rows only (never half a row). Two
  columns, each move's piece, its square, its time; the newest move lit softly; newest always in view unless you scrolled up. Black pieces need a light edge in the dark theme.
  A tap on a move looks back at it (feel-2's looking back), and feel-2's arrows aren't drawn in Focus mode. It redraws only when a move comes.
- "Your first move: 19 s", "Reconnecting…", "Draw offered", "Move 6 · Back to live": one fixed line of its own above the list, empty otherwise. The other player's draw offer, with
  Accept and Decline at full tap size, lies over the top of the list; the list under it doesn't move. Nothing shifts, ever.

## Part 2 (as Eric decided, Dec 30, message 192; pictures `pics/board-edge-phone.png`, `board-edge-computer.png`, drawn by `pics/e.cjs`): every 1 v 1, Focus mode and the normal screen
- Every captured piece shows left of each clock, straight on the page: no background, no bubble, nothing to tap.
- In the order they were taken: the first kind sits right beside the clock and never moves; the next kind goes to its left.
- Every kind the same way (Eric, message 194; close-up `pics/captured-close-up.png`): one = the piece; two = a small diagonal stack (the back one up and to the right), no number; three or more = still two stacked,
  with a tiny gray "×3" at the stack's upper right, like an exponent (10 px on a phone, 11 on a computer in the mock).
- Tight and even: the same gap between the drawn shapes (3.5 px on a phone, 5 on a computer in the mock), by each piece's own ink width, never equal boxes. The widest case (all 15, ×8): 111 px at 390, 103 at 360, 140 on a computer.
- **One distance around the board (Eric, message 193: "why does it keep drifting? … everything around the board should look nice. It's not random distances from it").** The name, the medal, the
  pieces and the clock all end the same few px from the board: their bottoms above it, their tops below it, measured on the ink (letters' caps and digits, the drawn piece), not on boxes with padding. 7 px in the
  mock at every size. Left and right they line up with the board's own edges. On a phone the title, the flag and the gear share one line, and the space saved goes to the board (at 360x640 it's 328 px in the mock, 288 today) and the list.
- **No box around the clock** (his words: "this dark thing around the clock … We probably don't even need that"): plain digits, the running clock in the text's color, the waiting one gray. The low-time warning stays,
  as the digits' color. The clock's width is fixed for its widest time, so nothing beside it moves.
- A test measures those distances on the ink at all 8 sizes, for all four parts, above and below.
- A fixed container that always fits the most there can be, empty until something is taken; nothing moves as it fills. The name gives way (smaller, then "…"), never the clock, the pieces or
  the board. On phones the rank shows as its medal only.
- Checked with a 16-letter name, the widest rank and clock and all 15 pieces taken, at all 8 sizes, light and dark. Black pieces get a light edge in the dark theme.
- Counted from the game's own moves (en passant too; a promoted piece counts as what it was when taken). Never from the material difference.
- One shared component and one pure function with unit tests: every other mode will use them.

## Part 3: moved to another helper (`board-edges.md`): the other modes' pictures. Not yours.

## Part 4: the tutorial line, in the 1 v 1 tutorial, after your first capture: one sentence pointing at them: "The pieces you've taken show up here."

Lane: targeted, plus the layout watch's check at every size. Five translations for new words. Tests: `focus-mode.spec.ts` (nothing moves between the start, a move, an offer, a lost
connection), the count, 360 px with the longest name. If a guard test in the common rules' list must change, ask the director first. Send part 1 and 2's stills as soon as they stand.
