# Rush's balance (Dec 31, 2026)

Small players of several styles played Rush against each other and against the computer. They are measuring tools, so the numbers below say
which ways to play are too strong or too weak. They don't say what is fun.

- **Run it:** `npx tsx packages/sim/scripts/rush-balance.ts <table> [battles a pair] [setting=value ...]`. The tables are named at the top of
  that file. `SHIFT=8000000` picks other battles than the ones the numbers were tuned on.
- **How sure:** a row against one opponent is good to about 5 points at 100 battles, 3.5 at 200 and 2.5 at 400.
- **Built on** pieces only (no cards), a tap for one fixed cost, and turned pieces that come back. The tables with cards are in this file's
  history. A change to the battle or the computer needs the tables run again.

## The goals

| Goal | Now |
|---|---|
| Every piece as a side's main one, 40 to 60% | 41 to 56% for eleven of the twelve. **The clock misses it, at 38%** |
| Defending wins at most 60% against a good player | 58%, and a side that pushes one file beats a defender 81% |
| A beginner wins 60 to 75% on easy, 30 to 45% on normal | 63% and 30% |
| One piece over and over against normal, under 40% | The fork is the most, at 38% |
| Two good players: 3 to 4.5 minutes, at most 25% to the whistle | Half are over by 3.6 minutes, 11% go to the whistle |
| Hard against itself under 4.5 minutes | 3.9 minutes, 25% go to the whistle |
| A good player wins about half on hard | **Missed:** 66% |
| Two fair answers to each piece, alone and three together | Three together: all twelve, counting an even trade. Alone: see below |

## Pieces

A piece costs what it's worth when it crosses. That works for all twelve.

| | cost and points | main piece, wins | | cost and points | main piece, wins |
|---|---|---|---|---|---|
| Pawn | 1 | 41 | King | 4 | 41 |
| Passed pawn | 1 | 45 | Jester | 2 | 45 |
| Knight | 3 | 45 | Clock | 2 | 38 |
| Bishop | 3 | 56 | Hand | 1 | 45 |
| Rook | 5 | 47 | Fork | 3 | 53 |
| Queen | 9 | 49 | Broker | 3 | 46 |

Wins against a good player by one who mostly sends that piece, 400 battles nothing was tuned on.

## What stops what

One piece, answered up to three seconds later. The answer keeps it from crossing at least 5 times in 6.

| | stopped by |
|---|---|
| Pawn | a pawn |
| Passed pawn | a pawn, a passed pawn, a hand |
| Knight | a jester, a king |
| Bishop | a king, two jesters |
| Rook | two pawns, a clock, a fork, a broker, a rook |
| Queen | two pawns, a jester, two clocks, two brokers, a queen, three forks, two rooks |
| King | a jester, a clock, three pawns, a fork, a king, a rook |
| Jester | two pawns, a clock |
| Clock | a pawn, a hand, two passed pawns, a jester, a clock |
| Hand | a pawn, a passed pawn, a hand |
| Fork | a clock, a fork |
| Broker | a fork, two clocks |

- **A pawn alone** has one answer, another pawn. Three pawns have two.
- **A bishop alone** has two, and both cost 4 to her 3.
- **A knight's second answer,** the king, costs 4 to its 3.

Three of a kind on files next to each other, answered by as many as five of one piece for no more than they cost. At most about one in ten of
them crosses.

| Three | stopped by (cost) |
|---|---|
| Pawns (3) | a fork (3), three pawns (3) |
| Passed pawns (3) | three pawns, passed pawns or hands (3) |
| Knights (9) | a king (4), three jesters (6), three forks (9) |
| Bishops (9) | two jesters (4), two forks (6) |
| Rooks (15) | two clocks (4), two forks (6), three brokers (9) |
| Queens (27) | two clocks (4), three jesters (6), three forks (9) |
| Kings (12) | a fork (3), a king (4), two clocks (4), three jesters (6), three brokers (9) |
| Jesters (6) | a fork (3), a king (4), three jesters or clocks (6) |
| Clocks (6) | three pawns, passed pawns or hands (3), three clocks (6) |
| Hands (3) | a fork (3), three pawns, passed pawns or hands (3) |
| Forks (9) | a clock (2), two forks (6) |
| Brokers (9) | three pawns (3), a king (4), three jesters or clocks (6), two forks (6), three brokers (9) |

## The hand

- Every side uses it, about 5 times a battle.
- A good player who never sends one wins 27%. One who leans on it wins 47%.
- Between two good players, this many cross in 100:

| | never pressed against another | after contact | after contact and a hand |
|---|---|---|---|
| Knight | 85 | 19 | 60 |
| Bishop | 53 | 16 | 38 (of 13) |
| Queen | 2 of 2 | 12 | 30 |
| Passed pawn | 93 | 7 | 25 |
| Pawn | 13 | 3 | 14 |
| Fork | 17 | 6 | 13 |
| Jester | 16 | 5 | 10 |
| King | 0 | 1 | 4 |
| Rook | none seen | 0 | 0 |
| Broker | 0 | 0 | 0 |
| Clock | 0 | 0 | 0 |

The first column still counts pieces stopped from a distance by a zap, a burst or a stomp. Each piece crosses an empty file alone.

## The computer

A beginner wins 63% on easy and 30% on normal, 400 battles each. Hard beat normal in all 100 battles. One piece over and over against normal, 50
battles each, wins: fork 38, pawn 24, passed pawn 24, queen 22, jester 20, clock 16, broker 16, bishop 10, king 2, and the knight, the rook and
the hand none.

## Things to watch

- **Rooks hardly ever cross** between good players, none of 415 that a hand had wound. They earn their cost by holding and shoving.
- **A queen falls to two pawns or one jester,** 2 of the meter for 9.
- **The board is fuller.** Two good players have about 12 pieces on it at once, 7 of them stopped. It was 6 and 1 or 2.
- **Clocks and forks answer a lot.** One clock stops five of the twelve pieces, one fork four.

## What was tried and dropped

- **Turned pieces that walk back to their own edge:** once a jester could turn a knight, knights won 18%.
- **A turned piece that walks back at full speed:** 40% of knights went off their own side, and defending won 65%.
- **A clock that clears pawns:** clocks alone beat normal 86%, and a clock stopped seven of the twelve.
- **Rooks that hold a queen:** at 5 of the meter that takes more life than balanced rooks can have.

## What the small players can't tell you

- **Hands.** They tap exactly when they mean to. A person taps the wrong piece, misses the file and looks at the wrong side.
- **What's noticed.** They see every piece after a set delay. A person misses one in a crowd.
- **Learning.** They never adapt. A person who loses to the same thing three times finds the answer, or finds something none of these do.
- **Fun.** Whether a whistle feels tense or a comeback feels earned is for a person to say.
