# Squads' frame starts where its board is the bigger (Dec 17)

A Squads playtest: at 1100 × 700 the board dropped from 448 px to 320 as the frame began; at 1280 × 800 it left 240 px empty.

- **The call:** the frame starts only where its board is at least the layout under it gives: width ≥ height + 534 px (`SQ_FRAME`, one
  query in the CSS and the code). Narrower windows keep the 1099 px layout, so the board grows with the window. The laptop, desktop
  and tablet across are unchanged.
- Also: the match's board 44 px down, as the votes'; "You" always whole in the turn order; the strip in two rows of four in a
  computer's column; an upright tablet's tiny boards on one line.
- Details: [squads.md](../areas/squads.md).
- **Dec 18:** where the frame starts is replaced by [2026-12-18-squads-frame-narrow.md](2026-12-18-squads-frame-narrow.md): the frame from
  1100 px, the standings' column only from the height plus 684 px.
