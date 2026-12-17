# His turn holds once, solo and online (Nov 30, 2026)

The director's call from job C (#1086 review, S1 and S2): one rule in `bossTurnHoldMs`, solo and online alike.
- What plays as your move lands (every boss's `turnHoldMs`, Grex's burn) holds his turn's first thinking, a step's or his move's. A later
  thinking of the same turn waits only what's left (`since`, from the turn's anchor: solo's `turnThinkMs`, the lobby's `thinkMinAt`,
  keyed by `turnHoldKey`). Before, his move after a step held it all again (online always; solo after the bounce), and solo's whole-turn
  steps (queen lock, Carrot Patch, watering, Repaint) didn't hold it at all.
- Birdie's moments are anchored at that first thinking in solo too (S2), and a reload in a step's thinking carries them on.
- `thinkHold` and `stepHoldMs` are gone. Shows (a step's moment, banners, the Last Stand) are untouched; alone, his move's thinking
  still counts from your move.
- Eric sees one floor's before and after first (`stills/boss-turn-hold`).

Eric's OK, Nov 30, 2026: "All good to go".
