# Rush's balance (Dec 31, 2026)

Small players of several styles played Rush against each other and against the computer. They are measuring tools, so the numbers below say
which ways to play are too strong or too weak. They don't say what is fun.

- **Run it:** `npx tsx packages/sim/scripts/rush-balance.ts <table> [battles a pair] [setting=value ...]`. The tables are named at the top of
  that file. `SHIFT=8000000` picks other battles than the ones the numbers were tuned on.
- **How sure:** a row against one opponent is good to about 5 points at 100 battles, 3.5 at 200 and 2.5 at 400.
- **Built on** pieces only (no cards), a tap for one fixed cost, and turned pieces that come back. The tables with cards are in this file's
  history. A change to the battle or the computer needs the tables run again.

## The goals

Life comes first: it follows the order a player expects, and win rates are tuned inside that order.

| Goal | Now |
|---|---|
| Someone who only taps wins at most 65% on easy, 25% on normal and 5% on hard, in each of six kinds | At most 50, 22 and 6%. See below |
| Those battles last 1:30 or more on normal, in the middle | 1:41 over the six kinds |
| A beginner wins 60 to 75% on easy | 67% |
| A beginner wins 30 to 45% on normal | 30%, and 31% in another set |
| A good player wins 65 to 85% on normal | 73% |
| A good player wins 45 to 60% on hard | 57%, and 56% in another set |
| Every piece as a side's main one, 35 to 62% | 37 to 62% for eight of the twelve. **The knight (69%), the pawn (34%), the passed pawn and the hand (33%) miss it** |
| Defending wins at most 60% against a good player | 57 and 59% in two runs of 800 |
| At most 4 stopped pieces on the board between good players | 2.7 to 2.9, of about 6.5 pieces |
| A rook and a king cross at least 15 in 100 after a hand | Rook 29, king 30 |
| One piece over and over against normal, under 40% | The pawn is the most, at 32% |
| Two good players: 3 to 4.5 minutes, at most 25% to the whistle | Half are over by 3.5 minutes, 16% go to the whistle |
| Hard against itself under 4.5 minutes | 3.2 minutes, 8% go to the whistle |
| At most 1 battle in 7 between computers with over 45 seconds without a point | **Missed:** normal 30%, hard 28%. See below |

## Someone who only taps

One tap every 1.2 seconds down a fixed list, never looking at the board. "Mix" is eight kinds of piece, "cheap" is the pawn, the hand, the passed
pawn and the bishop. 400 battles each, nothing tuned on them.

| | wins on easy | on normal | on hard | half of them over on normal by |
|---|---|---|---|---|
| Mix, one file | 19% | 11% | 6% | 1:59 |
| Cheap, one file | 36% | 14% | 3% | 1:56 |
| Mix, a file that moves now and then | 37% | 19% | 3% | 1:56 |
| Cheap, a file that moves now and then | 50% | 13% | 1% | 2:05 |
| Mix, another file each time | 32% | 4% | 0% | 1:07 |
| Cheap, another file each time | 10% | 3% | 0% | 1:05 |

- **On hard, the first kind is right at the limit:** 6% here, 3% in another 400 and 5% in 300 more.
- **The beginner** taps the mixed list as well, and aims at an empty file half the time.
- **Why these battles were so short:** about 35 points a minute crossed for both sides together, and 21 to 21 has room for about 40. The
  computer's own answers also walk on and score, so a better computer didn't make them longer. A slower meter at the first two levels did.
- **Another file each time still ends in about a minute:** nothing of theirs holds, so the computer wins that fast.

## Pieces

| | cost | points | life | main piece, wins | | cost | points | life | main piece, wins |
|---|---|---|---|---|---|---|---|---|---|
| Passed pawn | 1 | 1 | 48 | 33 | Knight | 4 | 3 | 92 | 69 |
| Hand | 1 | 1 | 65 | 33 | Fork | 3.5 | 2 | 110 | 56 |
| Pawn | 1 | 1 | 86 | 34 | Broker | 3.5 | 3 | 126 | 39 |
| Jester | 2 | 2 | 92 | 37 | King | 6 | 4 | 136 | 41 |
| Bishop | 2.5 | 3 | 95 | 58 | Rook | 7.5 | 5 | 240 | 57 |
| Clock | 1.5 | 1 | 98 | 40 | Queen | 10 | 9 | 258 | 62 |

Wins against a good player by one who mostly sends that piece, two sets of 400 battles nothing was tuned on. The two sets differ by up to 8 points.

## What stops what

One piece, answered up to three seconds later. The answer keeps it from crossing at least 5 times in 6.

| | stopped by |
|---|---|
| Pawn | a pawn |
| Passed pawn | a passed pawn (4 in 5) |
| Knight | a jester. A king stops it 3 times in 4 |
| Bishop | a jester, a clock (9 in 10) |
| Rook | three pawns, three clocks, two forks, two brokers, a rook, a queen |
| Queen | three clocks, five pawns, three brokers, a queen |
| King | two pawns, two clocks, a fork, a broker, a king, a rook |
| Jester | a king (3 in 4) |
| Clock | a pawn, a hand, two passed pawns, a clock |
| Hand | a pawn, a passed pawn, a hand |
| Fork | two clocks, a fork |
| Broker | two clocks, a fork |

- **A queen** is never stopped by jesters or pawns for less than half her cost: two jesters and four pawns both fail. A test holds this.
- **A bishop** has two answers for less than she costs, the clock (9 times in 10) and the jester.
- **Three pawns or three passed pawns** are all stopped by one fork, for 3.5.
- **Three bishops, rooks or queens at once** have no single kind of piece that stops nearly all of them for what they cost.

## The hand

- Nearly every side uses it (95 in 100), about 3.4 times a battle.
- A good player who never sends one wins 25%. One who leans on it wins 34%.
- Between two good players, this many cross in 100:

| | never pressed against another | after contact | after contact and a hand |
|---|---|---|---|
| Knight | 100 | 26 | 75 |
| Bishop | 100 | 12 | 5 of 24 |
| Queen | 1 of 1 | 33 | 2 of 3 |
| King | 20 of 20 | 9 | 30 |
| Rook | none seen | 7 | 29 |
| Jester | 95 | 10 | 3 of 16 |
| Fork | 76 | 12 | 19 |
| Broker | 0 of 42 | 0 | 7 |
| Pawn | 23 | 1 | 6 |
| Passed pawn | 92 | 1 | 0 of 5 |
| Clock | 1 | 0 | 0 of 25 |

The first column still counts pieces stopped from a distance by a zap, a burst or a stomp. Each piece crosses an empty file alone.

## The computer

One piece over and over against normal, 300 battles each, wins: pawn 32, jester 12, broker 6, and 5 or fewer for the rest. Hard beats
normal in 78 of 100 battles.

**Some battles never ended.** With a pile of stopped pawns on one file, both computers kept sending clocks down the file beside it, where the
clocks only met each other. On a level score that went on for good, in 3 of 3,000 hard battles. The computer now sends at most a few there, and
none of 6,000 battles did it.

## Stretches without a point

| 200 battles each | over 45 seconds | over 60 seconds | middle of the longest stretches |
|---|---|---|---|
| Normal against itself | 30% | 12% | 35 s |
| Hard against itself | 28% | 10% | 32 s |
| Good against good | 71% | 38% | 53 s |

- **The slower meter made these longer:** normal was at 12% and hard at 16% before it.
- **Good players answer each other well,** and most pieces trade for nothing. With 21 points to win and battles of 3 to 4.5 minutes, only about
  ten scores fit in a battle.

## Things to watch

- **The knight wins too often as a main piece.** At a cost of 5 it won 57%, but defending then won 62 to 68%: it's what gets past a wall.
- **The pawn, the passed pawn and the hand win a little too seldom as main pieces.** They earn their cost beside something bigger.
- **A rook falls to a queen** one against one. On the live version it held her.
- **Pawns and brokers hardly ever cross** between good players. They earn their cost by holding.

## What the small players can't tell you

- **Hands.** They tap exactly when they mean to. A person taps the wrong piece, misses the file and looks at the wrong side.
- **What's noticed.** They see every piece after a set delay. A person misses one in a crowd.
- **Learning.** They never adapt. A person who loses to the same thing three times finds the answer, or finds something none of these do.
- **Fun.** Whether a whistle feels tense or a comeback feels earned is for a person to say.
