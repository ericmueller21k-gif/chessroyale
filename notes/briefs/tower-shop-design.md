# Tower shop: design draft (Dec 5). For the build brief after the seal's art. Eric tunes from play.

Eric's goal: make the tower more balanced for the player; earn a tower-only currency after each game; spend it at the seal's shop in
the lobby on consumables that stay true to chess: the player never places anything; our engine picks where a piece lands, so it brings
you back without being instantly game-winning; something you save for, not buy every game; maybe a rotating shop.

Calls made (Eric can override): currency **Tickets** (arcade-style; distinct from coins, gold, tokens, keys); kept on the account across
climbs (D1, full lane); earned per floor won (more on higher floors; losses 0); one item carried into a floor; a party member's items are
their own. The shop shows 3 of the pool, re-rolled each floor cleared (some visits have nothing good).

First pool (all placements by our engine, a swing window like Alfil's Slam: worth about +1 to +2 pawns, never mate-in-one or a hanging
piece, never check):
1. Extra Pawn (cheap): at the start, a pawn on your 3rd rank in front of one of yours.
2. Reinforcement Bishop (mid): after your 10th move, a bishop on your back rank.
3. Comeback Knight (dear): waits until you're 2+ pawns behind after move 12, then lands; never behind: kept for the next floor.
4. Extra Life (dear, one a climb): a third heart for this climb.
5. Slow Start (mid): this floor's bosses' first power and ultimate meter come 5 turns later.
Later ideas: blocks (Mercenary's), a peek at the boss's next power.
Needs drawn later (Eric: not yet): the ticket icon, five item icons, where tickets show (lobby, floor room, the match's top bar).

## Eric, Dec 5 (second message): OK on the above, plus
- "Tickets are a good idea… we can draw our own tickets." The win's tickets come out on the RESULT SCREEN (not dispensed in the room):
  "they just kind of shoot out in different directions and then… land… or… stacks of 5… a single stack." Keep it small: tickets shoot
  out and settle into one stack, with a count.
- **God King: Cleanse** (bought at the shop, used in a match by tapping the God King; greyed until owned): clears everything on the board
  right now (frozen pieces thaw, fire under pieces, darkness, marks, and the like). It doesn't stop what a boss has scheduled (the Stranger's
  ult's later turns still come). Effect: a radiating white or green cleansing pulse from him. Needs each boss kit to say what Cleanse
  clears (enforced by the boss kit test). More God King items from this shop later ("upgrade him or buy stuff for him").
- Some items greyed with "Unlocks after floor N" until reached. Prices and unlock floors are tuned after the shop is built.
- Build order after the seal's OK: (1) shop + Tickets + result-screen stack + rotating 3; (2) piece items; (3) Extra Life, Slow Start;
  (4) Cleanse + animation. One PR each.
