# The tower shop's piece items (Dec 5, step 2)

Eric's design (notes/briefs/tower-shop-design.md): "the player never places anything; our engine picks where a piece lands, so it brings
you back without being instantly game-winning". The Extra Pawn, the Reinforcement Bishop and the Comeback Knight are on sale now; Extra
Life, Slow Start and Cleanse stay "Coming soon". How it works: [battle-tower.md](../areas/battle-tower.md), "The piece items".

Calls made (Eric can override any):

1. **The Extra Pawn waits for a pawn lost.** Eric's "at the start, a pawn on your 3rd rank" would be a ninth pawn, a position no chess game
   can reach: Stockfish refuses it (it would end the judge's and the bosses' engines). It lands as your turn begins once you have fewer
   than 8 pawns, on your third rank in front of a pawn of yours. Its card says so: "A pawn joins your third rank once you've lost a pawn."
2. **Every square passes the engine's own rules too.** A third bishop or knight is more pieces than promotions could make while you still
   have all 8 pawns, so the Bishop and the Knight wait for a square that's legal for the engine (usually a pawn traded first).
3. **One window for all three**, as Eric gave it: the gain in pawns (your expected score after the piece lands against before, both your
   move, in pawns of log-odds, as Alfil's Slam measures) in `TOWER_SHOP.pieces.swing` (1 to 2), nearest `target` (1.5). When no square is in
   it, the engine takes the one nearest it, and never refuses a legal square: the player paid for the item.
4. **What the window can and can't hold** (measured, real Stockfish at 20,000 nodes, 12 positions near level: chess `tower-items.test.ts`):
   the pawn lands between 0.55 and 2.09 pawns. A bishop or a knight is a whole piece: from a level position the engine reads a piece up as
   nearly won (6.4 to 7.9), so the window only makes it take the square worth least. The Knight lands only when you're 2 pawns down, so
   it brings you back. The Bishop as first built landed after move 10 whatever the score, a whole piece up in a level game. **The
   director's calls (Dec 6): it waits until you're also 2 pawns or more down in material (`bishopBehind`, 2; first 1, raised to 2 in the
   review of #1283),** because Eric's goal was a piece that "brings you back without being instantly game-winning". Both the Bishop and
   the Knight then leave you at most 1 pawn up in material. The Bishop's edge is landing from move 11 (after your 10th), the Knight's its
   squares (your half of the board). Prices stay for now: the tower shop v2 design re-prices every item. The top line says what each waits
   for, one condition at a time: "Wait: move 11" (the Knight's "move 13": the move it can land on, as that move begins; "move 10" until
   the delta review of #1283) until then, then "Wait: 2 pawns down" (the widest, "Reinforcement Bishop ·
   Wait: 2 pawns down", fits a 360 px phone's line: the chip about 225 px of the line's 242. "Waiting:" became "Wait:" on Dec 6: at 240 px,
   CI's Chromium cut the longer words by 2 px, so the words keep a margin; the e2e measures it).
5. **"2 pawns down" is material** (pawn 1, knight and bishop 3, rook 5, queen 9), not the engine's score: the same on every device and
   the server with no search, and what the top line can say plainly.
6. **The Knight's squares are your half of the board** (your ranks 1 to 4); the design didn't say where it lands.
7. **Never while you're in check, and never on a square a boss has marked** (a pie, a plant, fire, dough: the board layer's square marks).
   Besides the design's never check, never hanging and never a mate in one: never more of your material left hanging than before.
8. **The item is used when it lands, not when the floor begins.** The floor's start reads what you carry (`fight.item`); an item that
   never lands stays yours for the next floor (the design's rule for the Knight, kept for all three). Solo: the device says it landed
   (`POST /api/tower/item/use`, and its result's `used`), its word as the result's is. A party floor: the room uses each member's item as it
   lands, whatever the floor's end. Once per floor and account, by the floor's id. A solo floor left free (before your 2nd move, or our
   pause) is as if it never began: an item its landing used is given back, and lands again on the replay (the review of #1283).
9. **A party floor brings every member's item**, a host's climb's too (the items are each person's own, paid with their tickets). Each
   item lands as a step and moment of its own, so a second one can land at the same turn's start, after the first, or on a later turn.
   A member who left, was kicked or never came keeps their item: it's dropped from the floor before it lands (the review of #1283).
10. **Accepted edge:** an item carried into a solo floor and a party floor under way at once can land in both; it's used once.
11. **On screen:** the landing is a moment of its own as your turn begins. While the engine weighs the squares the bosses think, as for
    any step of theirs; then the banner names the item ("Tower item" and the piece in the boss's place: it isn't his power), and the piece
    drops onto its square with Alfil's landing's drop and thump. The top line shows your item from the floor's first frame, greyed with
    what it waits for now ("Wait: move 11", then "Wait: 2 pawns down"), lit as the piece comes down: a phone's under "Battle Tower · Floor N", a computer's in the tools'
    row beside the board, whose first column was empty.
12. **Test switch** `?item=1` (TEST_SWITCHES only, a test game): the floor starts with your e-pawn gone and two back-rank squares free, and the
    item's move and material rules hold at once.

From step 1's review: the shop's GET carries `paused` and every Buy greys with the paused line (m4); the carried item reads `n > 0` (nit 2).

From the review of #1283 (Dec 6), calls made here:
- **A free leave gives the item back** rather than never taking it: the device reports the landing as it happens (`POST
  /api/tower/item/use`), before anyone knows how the floor ends, so the stop gives back what that call used (op `tower-back:<fight>:<ledger
  id>`, once). A use now applies only while its floor is still under way, so no late call can take the item after the free leave gave it
  back. A party member's item that landed is still used if they leave early: the party played on with that piece.
- **Fair play:** a solo floor's record carries the item that landed (`fairplay_bosses.item`, from the ledger's use for that floor: the
  device's report of the landing, paid for with the item), and the review page shows it. Such a floor still counts as a win or a loss and
  in the run of floors won, but never as the strongest boss beaten or the highest floor won; the reason line says how many wins those two
  leave out. Helped wins must keep counting in the wins and their tail: the mark is the device's to make, so leaving them out there would
  let a cheat's device hide its wins behind items.

From the delta review of #1283 (Dec 6), calls made here:
- **A buy is refused while a solo floor of yours whose item has landed is under way** ("Finish the floor you're playing before you buy
  another item."): a free leave of that floor gives the item back, so a buy from a second tab meanwhile would leave you carrying two,
  past `TOWER_SHOP.carry`. It's a few lines (the buy's pre-read and the same condition in its ledger statement), so we refuse rather than
  accept the edge. A party floor never gives an item back, so it never refuses a buy.
- **The free leave and its give-back are one batch**: the give-back applies only while the floor is under way, in the same batch as the
  run's update, so both go in or neither (an error between them lost the item for good before).
- **A dropped item's ask is ended**: a party member who leaves while the host weighs their item has the ask ended, and the next item is
  asked afresh under a new key, so the host's late answer about the dropped one never lands the next one on the no-engine fallback.
- **Accepted:** a party floor that ends free for everyone, or whose room dies (`settleStale`), keeps a landed item used. The piece was
  played, and a refund there would need its own path. "Wait: 2 pawns down" also shows while you're already 2 down but in check or with no
  free square: it's true in spirit, and naming every condition would not fit the line.
