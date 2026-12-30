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

## Part 2: captured pieces in every 1 v 1 (Focus mode and the normal screen)
- One small pawn to the left of each clock, in the color of the pieces that player has taken, on a tile of the board's dark square color, the number taken in its corner.
  It's there from the start, greyed with no number until something is taken. What was left of the clock shifts over once, never during a game. Longest name + rank + pawn + clock must fit at 360 px.
- Tapped: a bubble grows out of it (about 150 ms, transform only) with every piece drawn out, pawns first, one row per kind. A tap anywhere closes it, and a tap on the board counts as that
  tap too (a bullet game mustn't lose a tap). Escape and Back close it. Open it where it covers the board least: downward over the list on a phone; on a computer, toward the right column.
- Counted from the game's own moves (en passant too, a promoted piece counts as what it was when taken: a queen). Never from the material difference.
- One shared component and one pure function with unit tests: every other mode will use them.

## Part 3: pictures first, no code: every other mode
Boss battle, a raid, 50 v 50, Squads' three boards, the tower, two boards, the Hidden Boss's phases, a watched game: where the two pawns go on phone and computer without anything moving or
shrinking. Say what "captured" means where a boss's power removes or adds pieces (a capture is a move that takes a piece; what a power removes isn't). Real screens, one sheet for phones and one
for computers, on `stills/captured-pieces`. The director sends them to Eric before anything is built there.

## Part 4: the tutorial line, in the 1 v 1 tutorial, after your first capture: one sentence pointing at the pawn: "Tap the pawn to see the pieces you've taken."

Lane: targeted, plus the layout watch's check at every size. Five translations for new words. Tests: `focus-mode.spec.ts` (nothing moves between the start, a move, an offer, a lost
connection), the bubble, the count, 360 px with the longest name. If a guard test in the common rules' list must change, ask the director first. Send part 1 and 2's stills as soon as they stand.
