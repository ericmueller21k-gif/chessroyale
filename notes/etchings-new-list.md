# A new list of etchings (Dec 30)

**33 etchings in place of 52, and a rarer tier now counts faster.** 18 stay, 34 go and 15 are new. Every one moves in nearly every week.

"A week" is the average for a 1000 to 1700 player over 35 one-on-one games. I measured it on 8,671 real rated Lichess games (October 2026, 3 to
15 minutes, at least 5 moves each). That's the earlier sample made bigger, and the old etchings came out the same.

## The list

| Etching | What it counts | A week | |
|---|---|---|---|
| **Silver** (60%) | | | |
| Knights taken | | 51 | keep |
| Bishops taken | | 47 | keep |
| Games finished | games you finish wearing it | 35 | **new** |
| Captures with check | captures that also give check | 30 | **new** |
| Rooks taken | | 28 | keep |
| Castles | times you castle | 26 | **new** |
| Queens taken | | 18 | keep, was Gold |
| Wins | | 17 | keep |
| Captures with the king | | 13 | keep, was Platinum |
| Wins keeping your queen | games you win without losing a queen | 10 | **new** |
| Quick wins | wins in 30 moves or fewer | 9 | **new** |
| Forks | moves that attack two bigger pieces at once | 8 | **new** |
| Comeback wins | wins after being 2 or more points behind | 6 | **new** |
| Checkmates | | 5 | keep, was Gold |
| **Gold** (28%) | | | |
| Pawns taken | | 122 | keep, was Silver |
| Back-to-back captures | captures right after another of your captures | 71 | **new** |
| Captures with a pawn | | 68 | keep, was Silver |
| Captures with a bishop | | 50 | keep |
| Captures with a knight | | 47 | keep |
| Captures with a rook | | 42 | keep |
| Bigger pieces taken | pieces you take with a smaller one | 38 | **new** |
| **Platinum** (10%) | | | |
| Pieces taken | everything you take, pawns too | 268 | keep, was Gold |
| Captures on their side | captures on their half of the board | 156 | **new** |
| Checks given | | 93 | **new** |
| Free pieces taken | pieces, not pawns, that nothing protected | 69 | **new** |
| Endgame captures | captures once both queens are gone | 61 | **new** |
| Captures with the queen | | 47 | keep |
| **Transcendent** (2%) | **three counts each** | | |
| Queen's Guard | her captures, moves and checks | 47, 146, 38 | keep |
| Rook's Rampart | the same for rooks | 42, 180, 25 | keep |
| Knight Errant | the same for knights | 47, 199, 13 | keep |
| Bishop's Miter | the same for bishops | 50, 173, 13 | keep, new spelling |
| Pawn's March | pawn captures, moves and promotions | 68, 312, 3 | **new** |
| King's Crown | king captures, moves and checks escaped | 13, 146, 85 | **new** |

## What gets better

| | Today | New |
|---|---|---|
| Middle Silver, a week | 17 | 18 |
| Middle Gold | 6 | 50 |
| Middle Platinum | 1.8 | 81 |
| Slowest in Silver, Gold, Platinum | 4.4, 1.6, 0 | 4.9, 38, 47 |
| Forges that give under 10 a week | 42% | 17% |

- **The slowest four in Silver are the ones people brag about:** Checkmates, Comeback wins, Forks and Quick wins. Each still moves in more than
  99% of weeks. They sit in Silver so nobody gets a slow one from a Platinum forge.
- **One choice for Eric:** if Checkmates should feel rare, it can go to Platinum, at 5 a week beside others at 47 or more. I'd leave it in Silver.

## What goes, and why

- **All 30 "X taken with Y".** Most read like each other and half add fewer than 7 a week. "Bigger pieces taken" keeps the fun part of them, a small
  piece taking a big one, in one etching that moves 38 a week.
- **Promotions** (3 a week) moves into Pawn's March, beside two fast counts.
- **En passant** (0.5 a week), **Underpromotions** (0.07) and **Bosses beaten** (0 today). Bosses beaten can come back when raids open to everyone.

**Measured and left out:** wins on time (3), wins with under 10 seconds left (0.7), double checks (0.3), discovered checks (2), wins in 25 moves
(6; 30 moves gives 9), wins as Black (8, dull), points taken (726, but it rises and falls with Pieces taken), and recaptures (98, mostly forced).

## The Transcendent four: keep them

They're the best in the game: three counts, and all of them move. I'd add the pawn and the king so every piece has one. If that's too much work
for now, leave those two out and the other 31 still stand. "Mitre" is the British spelling; it should be "Miter".

## The odds text

- The tier odds stay 60, 28, 10 and 2.
- The number of etchings under each tier becomes 14, 7, 6 and 6 (today 19, 18, 11 and 4), if the window still shows it.
- "Rarest etchings" changes from 0.5% each to **0.33% each**, because six share the 2%. It stays 0.5% with only the four.
- One Silver is about 4.3%, one Gold 4% and one Platinum 1.7%. The game works all of these out from the list, so nobody types them in.
- The example under Silver ("Knights taken with a bishop") has to change, since that etching goes. The internal handbook and six languages need the
  new names.

## What it costs the server

- **Reading a game:** almost nothing. Today it takes about 9 ms a game on this machine. Checking for forks and free pieces, the only heavy
  additions, adds about 0.3 ms.
- **Writing:** a little more. A row is saved each time a worn etching moves, and these move in about 60% of games on average, up from 38%. So about
  1.6 times the rows, still at most one per worn etching per game.

## What the builder needs to know

- **Old etchings keep working.** Retired ids stay readable and only stop being given out. Only admins own any. An etching that changes tier keeps the
  tier saved on the item; new ones get the new tier.
- **Definitions I measured:** a fork is a move by a pawn, knight, bishop or rook where that piece then attacks two or more enemy pieces worth more
  than itself, the king included. It counts even if the piece can be taken back. A comeback is a win after being 2 or more points of material behind
  on two of your turns in a row. Bishops and knights are worth the same, so neither is "bigger". For a free piece, no enemy piece could move to that
  square after the capture, ignoring pins.
- **Four need more than one move to read:** Quick wins, Comeback wins, Wins keeping your queen and Games finished. A 1 v 1 has the whole game at the
  end, so they're easy there. 50 v 50 and Squads save counts move by move, so they need a little more saved. Back-to-back captures needs your side's
  last move, and checks escaped needs the position before yours.
- **Those four never pop during a game.** They go up on the end page.
- The unit test that pins the list at 52 changes to 33.

## Not checked

- 50 v 50 and Squads growth: I have no real games from them, and they'll be slower.
- Bullet: the sample starts at 3-minute games.
- One real player's week. I mixed games from many players, so someone who never castles, for example, will see fewer Castles.
