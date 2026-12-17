# The Stranger's Gravity Well: the rules (Dec 10, 2026)

Eric, Dec 10: "I think I want to have him be played every 10 levels ... he'll have like some new moves that he uses. So I want to add
a move called Gravity Well ... it starts pulling pieces into the center of it. So like pieces on the outside, on both sides of the
board, get kind of dragged in a little bit ... it gives him basically a move or two advantage ... the more pieces we can pull away from
the outside of the board in a bit, the cooler effect ... he uses this ult instead of his other like fire and ice one."

The director's calls:

1. **His floors.** Every tenth floor is his alone, 10 to 90 (`BATTLE_TOWER.bossFloors`; 10, 30 and 50 before). His unlock is unchanged.
2. **Which ultimate.** His floors take `BATTLE_TOWER.bossFloorUltimates.stranger` by turns: the storm on 10, 30, 50, 70 and 90, Gravity
   Well on 20, 40, 60 and 80, until more moves are made. Outside the tower he keeps his storm. Test link: `&power=gravity`.
3. **The new position** is picked and checked the way Big Boy's Big Bounce is.
4. **The look** is round 2. Round 1 shows a stand-in: its banner, then the pieces slide with the board's own move animation.

The helper's calls (round 1):

- **It comes at the start of his turn**, after your move and before his, as the Big Bounce does (Eric: "it's on his turn"). The brief
  said "the same side to move as the storm leaves it", but the storm moves no pieces: its knock-back is drawn only. The Big Bounce is
  the game's proven way to change a position between moves (candidates from the seed, the same list on the server, the host and solo;
  the host's engines pick; the server lands only a position on its own list), so Gravity Well is a step of that kind, with the Bounce's
  engine budgets (`bounceScreenNodes`, `bounceNodes`) and its pawn measure (`bouncePawnLogit`). The engine work is on a device (solo:
  yours; online: the host's), never the server's: no new server cost.
- **What moves.** Pieces of both sides on the board's two outer rings (`wellPieces`: 6 to 10 a candidate, at least `wellMin` 3), each 1
  or 2 squares (`wellReach`) to an empty square a ring further in, with neither its file nor its rank further from the middle. Nothing
  is captured, and no piece lands on a square another was just pulled off, so every piece slides onto a square that was empty.
- **Kings never move.** Every power of his spares kings, and a king pulled off its rank is the likeliest way to an unfair position.
  Castling rights go with a rook pulled off its corner; en passant is cleared.
- **A legal position.** Neither king in check (the Bounce's rule: it never checks him either), no pawn on the first or last rank
  (those squares are never "nearer the middle"), a bishop stays on its color, he has a move, he gets no promotion he didn't have, and
  the engine accepts the position. A candidate that leaves more of your material hanging than before is dropped.
- **Favors him.** The pick costs you 0.3 to 1.5 pawns (`wellLoss`; Eric's "a move or two advantage", near the Bounce's half a pawn to a
  pawn and a half), and inside that band the candidate that moves the most pieces wins, then the one nearest `wellTarget` 0.8 (Eric: the
  more pieces, the cooler). None in the band: the nearest below it, never a position better for you, never a forced mate. No engine
  answer, or an answer that isn't on the server's list: the well comes and nothing moves, as with the Bounce.
- **Once a battle** (`wellMax` 1; the brief's "one ultimate a game"). His storm stays at up to two (`stormMax`), unchanged. His
  Frostfire waits from the well's warning until `stormRest` turns after it, and the well waits while a Frostfire strike is under way.
- **How a battle knows.** His set-up reads `settings.towerFloor` (core `floorUltimate`) or the test switch and writes
  `stranger.ult: "gravity"` into his state as the battle starts, so solo, the server and a restored battle agree. The rage warning
  names this battle's ultimate (`BossUi.ultimate.in`).
- **Left for later, on purpose:** his card's power words and the tower's floor screens still say only "Storm of Two Worlds"
  (`power-words.ts`); the players' Handbook has no line for the well yet. Both wait for the look, so its words are written once.
