# Scoresheets: the proposal (Dec 16, mockups on `stills/scoresheet-mockup`; Eric decides)

## Where it shows (the game screens don't change)
- **The item's card** (Locker, profile, trade): one cream "Scoresheet" plate under the color and purity: the stat's mark, its name, the
  count ("♛ Queens taken 214"). This is its main home.
- **The Locker and trade tiles:** a small scoresheet mark in the bottom-left corner, the one corner a tile leaves free. No number.
  A copy with a Scoresheet never stacks with its plain twins (a stack shows only its purest copy), so it stands as its own tile.
- **The end page:** only when a worn copy's count went up: one row at the foot of the quest box, drawn like a quest row (the item's
  picture, "Queens taken", the item's name, the count and "+2"). It comes with the result, so it's there from the first paint and nothing
  moves. Two worn copies that both counted: two rows. Changed from the brief's plain line: the quest box is the end page's existing
  "what this game did" box, so the row reuses its look and adds no new box.
- **Never on the board or in a match's screens.** Deleting a copy with one: the delete dialog adds "Its Scoresheet goes with it."

## The 18 stats (each a mark and a short name; the mark is the game's own pieces or notation)
A dark piece is a piece you took; a light piece with "×" is the piece that took it.
- **What you took** (shop and crates): Pawns, Knights, Bishops, Rooks, Queens, Pieces (all) taken.
- **What took it** (crates only): Pawn, Knight, Bishop, Rook, Queen, King captures.
- **Moments:** Checkmates `#` (shop and crates); Promotions `=♕`, En passant `e.p.`, Underpromotions `=♘` (crates only).
- **Results:** Wins (shop and crates); Bosses beaten (crates only).
- Cut from the first list: **Checks** (it climbs every game and means little) and **Best moves** (it rests on the judge, which runs partly
  on players' devices, so it can't come from the server's record alone).
- The shop sells 8 (the six "taken", Checkmates, Wins). Crates roll all 18, so the rare ones are worth finding.

## What counts as "your capture" (from the server's match record only, never the client)
- **Counts:** 1 v 1 from the queue (ranked and unranked), Squads and Classic: a capture on a move you played. 50 v 50 and online boss
  raids: a capture the crowd played when it was the move you voted for. Bosses beaten: online raids and Boss Battle parties the server
  checked. Counted at the match's end, in the same write as its results, for the copies you wore when it started.
- **Doesn't count:** anything on your device alone (Boss alone, a solo raid, the Battle Tower, games against bots), friends' lobbies and
  private games (two friends could feed each other captures), any game that rested on one device's word (it pays as solo), test games,
  and games while an account is in fair play's lock. A game fair play later voids takes its counts back off (each game's count is its
  own row, so the sum stays right).

## Drops
A Transcendent item or a rider from a crate comes with a Scoresheet **10% of the time** (a crate's Transcendent and rider tiles are about
2% each, so about 0.4% of crates), its stat one of the 18, evenly. Its count starts at 0. The odds panels, the FAQ and the Handbook say so;
a retried open lands the same (`landedOn`).

## The shop
**400 coins** (the bundle's and a rank board's price: about a day of play coins). Pick the stat, pick the copy (copies that have one show
greyed, "Has one"), then confirm: "Once it's on, it's part of this item for good. It can't be moved, taken off or returned." One per copy.
Earned coins go first, as every coin buy. It isn't one of the two item returns, and the confirm says so before the buy.

## Trades
It stays on the copy, count and all, wherever the copy goes (the count is the copy's history, every owner's). A copy that got a bought
Scoresheet waits `boughtDays` (30) from that buy before it can be traded, as a copy that came after a coin purchase does, so coins bought
with money can't be passed on through it.
