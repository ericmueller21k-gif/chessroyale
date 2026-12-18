# The layout sweep: every screen at the six sizes, and one board-sizing rule (Dec 2, 2026)

Eric, Dec 2: "for the majority of things we do want to set things to fit the size when it makes sense ... if you're not sure, let me know."

- The stills tool covers every screen a player meets (45 screens, six sizes, about 13 minutes on 3 workers; it now runs its cases side by
  side). Report: `reports/layout-sweep.md`; stills on `stills/layout-sweep`.
- The rule: a board's side is the smaller of its column's width and the app's height (`--app-h`) less its screen's room. No px cap on a
  board and never `100vh`. Previews (mini boards in cards and grids, the tiny boards, the Colosseum's flat board) are the exception.
- Fixed here: the review list's move board (260 px at most → the list's width), the results review board (`100vh` → `--app-h`), the
  locker's tabs on one row at 360 px. My call: these three are plain leftovers, so they ship without asking.
- Left for Eric (four questions in the report): the Colosseum's flat board on a phone, where an end screen with little to show sits, the
  phone's sign-in box under the demo, and the 1 v 1 result's order on a phone. Moving the phone rules into `board-size.css` is listed as a
  bigger change, after the tablet work.

## Eric's answers (Dec 2, 21:00)

Q1 the Colosseum: as is. Q2 the short end screens: both in the middle (they already were; `endPage` in resign.spec.ts guards it). Q3: the
sign-in box first on a phone and an upright tablet. Q4: the 1 v 1's result, the review before the chat. Then, at the director's word (Eric:
the upright tablet stills "look like shit"), the tablet fix merged in and every screen re-shot at 1024 × 1366: the 1 v 1 result's review
board now fills the room to the chat (it kept room for the boss review's lines). My call: sign-in and the 1 v 1 result on an upright tablet
follow the phone's order, since a tablet takes the phone's layout.

## Wide computers (Dec 2, Eric via the director)

Eric, at 2048 × 1152: "size up everything to fit the height of the board ... literally just scaling it." The 1 v 1's panel (in play and the
end page) is the laptop's at 1366 × 768 scaled by the board's height over the laptop's (`--dv-z`, at most 1.6) on windows taller than 768 px.
My calls: in play too, since the end page's board must stay where the game's was; only the 1 v 1, since the other board-and-column screens
already span the board.

## The upright tablet's pages scaled up (Dec 2, Eric via the director)

Eric: the phone's pages on a tablet "the same as mobile", just bigger, about 75% of the width, not edge to edge. One zoom (`--tz`, styles.css)
for the front door's column, sign-in and the end screens without a board: the 560 px column at 78% of the width, capped by the height as a
1000 px phone (1.37 at 1024 × 1366). The crate opening's stage scales up whole on a tablet too (up to 1.8). My calls: the results with a
review board stay as they are (the board already fills the width); the end screens' stack is 520 px there (about 70%); the height bound is
1000 px because 900 let the 50 v 50's lobby run past the window.
