# Brief G: every boss, every key size, with your pawn (Eric, Dec 5)

Opus, effort high (characters; drawing and layout), targeted lane. After job F (Chandy) lands, reusing its "stand where he fits, face the
piece" logic. Eric, Dec 5, on Chandy's results screen (notes/assets/eric-dec5/chandy-results.png: drawn half off the left edge with room
to his right): *"Even though he has a big size, he clearly could be moved over to the right a bit, which means we haven't actually audited
and gone and looked at every boss on every different screen size with a pawn and seen how it looks and just made logical decisions
about sizing."* and *"we just need to make sure, depending on what view it is, he actually has room ... we'll probably have to run a check
for every boss to make sure there's not more of these things."*

- A sheet: every boss (and the God King) × every key size (`KEY_SIZES`), on the game screen (the dock and each in-board moment that moves
  him) and the results screen, with your pawn beside him. The standing rule (docs/rules/eric.md): a figure keeps its size against the
  others on every screen.
- One rule in shared code, not per boss: a boss's figure is placed where it fits whole (never clipped by the screen or squeezed into the
  board), turned to face what he acts on; on the results screen centered in its half with room for his prop.
- Fix what the sheet shows; the sheet goes in the PR (before and after). A guard: one focused check in the existing characters spec that
  every boss's box lies inside the viewport at each key size.
