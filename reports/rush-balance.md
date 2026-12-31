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
| Every piece as a side's main one, 35 to 62% | 39 to 62% for ten of the twelve. **The pawn (32%) and the passed pawn (33%) miss it** |
| Defending wins at most 60% against a good player | 55 and 58% in two runs of 400 |
| At most 4 stopped pieces on the board between good players | 3.6 to 3.8, of about 8 pieces |
| A rook and a king cross at least 15 in 100 after a hand | Rook 30, king 43 |
| A beginner wins 60 to 75% on easy | 63% |
| A beginner wins 35 to 45% on normal | **Missed:** 33% over 3,200 battles. Sets of 400 ran from 28 to 38% |
| A good player wins 45 to 60% on hard | 59% |
| One piece over and over against normal, under 40% | The broker is the most, at 28% |
| Two good players: 3 to 4.5 minutes, at most 25% to the whistle | Half are over by 3.3 to 3.6 minutes, 9 to 13% go to the whistle |
| Hard against itself under 4.5 minutes | 2.7 minutes, 5% go to the whistle |
| At most 1 battle in 10 with over 45 seconds without a point | **Missed:** normal 12%, hard 16%, good players 63%. See below |

## Pieces

| | cost | points | life | main piece, wins | | cost | points | life | main piece, wins |
|---|---|---|---|---|---|---|---|---|---|
| Passed pawn | 1 | 1 | 48 | 33 | Knight | 4 | 3 | 92 | 62 |
| Hand | 1 | 1 | 65 | 43 | Fork | 3.5 | 2 | 110 | 48 |
| Pawn | 1 | 1 | 86 | 32 | Broker | 3.5 | 3 | 126 | 40 |
| Jester | 2 | 2 | 92 | 40 | King | 6 | 4 | 136 | 39 |
| Bishop | 1.5 | 3 | 95 | 46 | Rook | 7.5 | 5 | 240 | 54 |
| Clock | 1.5 | 1 | 98 | 41 | Queen | 10 | 9 | 265 | 55 |

Wins against a good player by one who mostly sends that piece, 400 battles nothing was tuned on.

## What stops what

One piece, answered up to three seconds later. The answer keeps it from crossing at least 5 times in 6.

| | stopped by |
|---|---|
| Pawn | a pawn |
| Passed pawn | a passed pawn (4 in 5) |
| Knight | a jester. A king stops it 3 times in 4 |
| Bishop | a jester. A fork stops it 3 times in 4 |
| Rook | three pawns, three clocks, two forks, two brokers, a rook, a queen |
| Queen | three clocks, five pawns, three brokers, a queen |
| King | two pawns, two clocks, a fork, a broker, a king, a rook |
| Jester | a king (3 in 4) |
| Clock | a pawn, a hand, two passed pawns, a clock |
| Hand | a pawn, a passed pawn, a hand |
| Fork | two clocks, a fork |
| Broker | two clocks, a fork |

- **A queen** is never stopped by jesters or pawns for less than half her cost: two jesters and four pawns both fail. A test holds this.
- **A bishop** has one answer that costs about what she does, the jester. The fork costs 3.5 to her 1.5.
- **Three pawns or three passed pawns** are all stopped by one fork, for 3.5.
- **Three bishops, rooks or queens at once** have no single kind of piece that stops nearly all of them for what they cost.

## The hand

- Every side uses it, about 3.5 times a battle.
- A good player who never sends one wins 29%. One who leans on it wins 39%.
- Between two good players, this many cross in 100:

| | never pressed against another | after contact | after contact and a hand |
|---|---|---|---|
| Knight | 98 | 30 | 76 |
| Bishop | 94 | 12 | 42 (of 31) |
| Queen | none seen | 32 | 4 of 8 |
| King | 20 of 21 | 11 | 43 |
| Rook | none seen | 4 | 30 |
| Jester | 91 | 11 | 35 (of 40) |
| Fork | 75 | 11 | 27 |
| Broker | 0 | 0 | 8 |
| Pawn | 18 | 1 | 5 |
| Passed pawn | 93 | 2 | 1 of 10 |
| Clock | 1 | 0 | 0 |

The first column still counts pieces stopped from a distance by a zap, a burst or a stomp. Each piece crosses an empty file alone.

## The computer

One piece over and over against normal, 100 battles each, wins: broker 28, bishop 27, passed pawn 23, clock 19, queen 17, pawn 12, jester 12,
fork 8, king 3, hand 1, and the knight and the rook none. Hard beats normal in 78 of 100 battles.

## Stretches without a point

| 200 battles each | over 45 seconds | over 60 seconds | middle of the longest stretches |
|---|---|---|---|
| Normal against itself | 12% | 5% | 27 s |
| Hard against itself | 16% | 6% | 28 s |
| Good against good | 63% | 34% | 51 s |

- **The computer used to jam its own files.** Five pieces were waiting on one side in 32 to 41% of its battles. It now leaves a jammed file, and
  that no longer happens.
- **Good players answer each other well,** and most pieces trade for nothing. With 21 points to win and battles of 3 to 4.5 minutes, only about
  ten scores fit in a battle. Chance alone then leaves a gap over 45 seconds in about two battles in three.
- **A meter a third faster** lowers it to 43%, and battles shorten to 2.7 minutes. A bigger bonus for the side behind gave 54%.

## Things to watch

- **A bishop costs half her points.** At 2 of the meter she won 31% as a main piece.
- **A rook falls to a queen** one against one. On the live version it held her.
- **Pawns and brokers hardly ever cross** between good players. They earn their cost by holding.

## What the small players can't tell you

- **Hands.** They tap exactly when they mean to. A person taps the wrong piece, misses the file and looks at the wrong side.
- **What's noticed.** They see every piece after a set delay. A person misses one in a crowd.
- **Learning.** They never adapt. A person who loses to the same thing three times finds the answer, or finds something none of these do.
- **Fun.** Whether a whistle feels tense or a comeback feels earned is for a person to say.
