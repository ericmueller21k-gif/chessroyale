# The Battle Tower beside the board, round 2 (Dec 8, 2026)

Eric, Dec 8, asking again: the moves behind the pawn and king; the Moves box sized to its room; no box round the God King; him
whole; his menu twice as big.

**What cut him:** `.gm-main`'s `overflow: clip` (Dec 4). The centered game frame's edge is 10 px inside a
1360 px window, 37 px inside 1920 and 177 px inside 2560. Sized to the window, his cape past the frame was cut.
Nothing in Chrome. **Why #1329 missed it:** its check measured him against the window,
never against what clips him, and its stills weren't laid beside Eric's. Now the clip is on `#app` (the window's edges), `fitSides`
measures every clipping box (`clipEdges`), and `boss-side.spec.ts` checks his drawn pixels against each, menu open and sword up.

**The box:** his open gold ring and the focus ring: gone.

Calls:
- He, your pawn and the team draw over the Moves box. Drops #1329's "his tallest beat may cross the box's foot".
- The Moves box: the board less 152 px a size less 12 ("twice" never bound); a party keeps the chat's 150 px.
- The menu 2x beside the board, else the largest step that's whole, above his drawing. Under the board (phone, tablet upright) it opens
  over the board, so it keeps its size: 2x covered half the board.
- The menu stays inside the screen; only figures use the room past the frame.
