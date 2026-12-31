# Rush's balance (Dec 31, 2026)

Small players of several styles played Rush against each other and against the computer. They are measuring tools, so the numbers below say
which ways to play are too strong or too weak. They don't say what is fun.

- **Run it:** `npx tsx packages/sim/scripts/rush-balance.ts <table> [battles a pair] [setting=value ...]`. The tables are named at the top of
  that file. `SHIFT=8000000` picks other battles than the ones the numbers were tuned on.
- **How sure:** a row against one opponent is good to about 5 points at 100 battles, 3.5 at 200 and 2.5 at 400.
- **Built on** battles to 100 points and 10 minutes at 80% speed, with champions on both sides, the ready-made decks in every pairing, and no cards.
  Times are minutes on the clock. A change to the battle or the computer needs the tables run again.

## The goals

Life comes first: it follows the order a player expects, and win rates are tuned inside that order.

| Goal | Now |
|---|---|
| A new player isn't buried in the first minute on easy or normal | Behind by 1 to 3 points in the middle at 1:00. At most 11 in 100 are 10 or more behind |
| A slow beginner (a tap every 4.5 seconds) wins at least 50% on easy | 62% |
| A slow beginner wins at least 25% on normal | 36% |
| Battles of 4 to 7 minutes in the middle, not over before 3 | Beginners 2.9 to 4.7, a good player 4.7 on easy, 6.6 on normal and 6.7 on hard. **Two good players take 8.1, and 28% go to the whistle** |
| Someone who only taps wins at most 65% on easy, 25% on normal and 5% on hard | **Missed by some kinds.** See below |
| A good player wins 65 to 85% on normal | 77% |
| A good player wins 45 to 60% on hard | **66%** |
| Every piece as a side's main one, 35 to 62% | 38 to 63%: the rook is one point over |
| Defending wins at most 60% against a good player | 59% |
| At most 4 stopped pieces on the board between good players | 1.8, of about 6.6 pieces |
| One piece over and over against normal, under 40% | The pawn is the most, at 14% |

## The first minute, and beginners

A beginner taps down a mixed list and aims at an empty file half the time. They play any champion that lights up. 200 battles each, nothing tuned on them.

| a tap every | easy: wins | points ahead at 1:00 | minutes | normal: wins | points ahead at 1:00 | minutes | hard: wins |
|---|---|---|---|---|---|---|---|
| 1.2 s | 73% | 1 | 2.9 | 24% | -2 | 3.2 | 2% |
| 2 s | 62% | -1 | 3.1 | 34% | -2 | 3.4 | 17% |
| 3 s | 51% | -2 | 3.6 | 29% | -3 | 3.7 | 12% |
| 4.5 s | 62% | -1 | 3.9 | 36% | -3 | 4.4 | 10% |
| 6 s | 56% | -1 | 4.3 | 24% | -3 | 4.7 | 4% |

- **Easing off is what does it.** On easy and normal the computer stops attacking for a while against someone who sends fewer than 16 pieces a minute.
  Without it the 4.5-second beginner wins 24% on easy and 14% on normal, in 200 battles.
- **Someone who sends nothing at all still loses** in 4 to 5 minutes.

## Someone who only taps

A list tapped in order, never looking at the board. "Mix" is eight kinds of piece, "cheap" is the pawn, the hand, the passed pawn and the bishop. 100
battles each. Each cell: mix on one file / cheap on one file / mix, moving now and then / cheap, moving now and then / mix, another file each time / cheap, another file each time.

| a tap every | easy, wins in 100 | normal | hard |
|---|---|---|---|
| 1.2 s | 19/22/43/47/42/35 | 16/17/13/4/7/5 | 14/9/13/3/0/1 |
| 2 s | 30/11/40/38/65/39 | 15/2/12/12/32/8 | 15/2/16/2/13/7 |
| 3 s | 46/24/47/21/54/29 | 19/15/32/7/37/4 | 11/2/14/5/10/2 |
| 4.5 s | 77/51/75/47/67/63 | 51/4/44/11/42/32 | 19/1/7/4/6/5 |
| 6 s | 78/53/60/48/50/59 | 45/14/29/9/26/19 | 4/2/5/1/7/1 |

- **The slow ones are over the limits on easy and normal** because the computer can't tell them from a beginner. The two goals pull against each other,
  and the beginner's comes first.
- **On hard the best wins 19%, over the goal of 5%.** More speed for the computer didn't bring it down.

## Pieces

| | cost | points | life | main piece, wins | | cost | points | life | main piece, wins |
|---|---|---|---|---|---|---|---|---|---|
| Passed pawn | 1 | 1 | 48 | 52 | Knight | 4 | 3 | 92 | 52 |
| Hand | 1 | 1 | 65 | 48 | Fork | 3.5 | 2 | 110 | 55 |
| Pawn | 1 | 1 | 86 | 48 | Broker | 3.5 | 3 | 126 | 61 |
| Jester | 2 | 2 | 92 | 38 | King | 6 | 4 | 136 | 51 |
| Bishop | 2.5 | 3 | 95 | 48 | Rook | 7.5 | 5 | 240 | 63 |
| Clock | 1.5 | 1 | 98 | 58 | Queen | 10 | 9 | 258 | 52 |

Wins against a good player by one who mostly sends that piece, 128 battles each, so good to about 4 or 5 points.

## What stops what

Without champions. One piece, answered up to three seconds later. The answer keeps it from crossing at least 5 times in 6.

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

Measured in battles to 21 without champions, and not again since.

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

One piece over and over without champions against the computer with them, 64 battles each:

- **Easy:** pawn 45%, clock 41%, broker 34%, passed pawn 8%, and 3% or fewer for the rest.
- **Normal:** pawn 14%, broker 9%, and 5% or fewer for the rest.
- **Hard:** broker 13%, and 5% or fewer for the rest.

Hard beats normal in 71 of 100 battles, and normal beats easy in 84.

**Some battles never ended.** With a pile of stopped pawns on one file, both computers kept sending clocks down the file beside it, where the
clocks only met each other. On a level score that went on for good, in 3 of 3,000 hard battles. The computer now sends at most a few there, and
none of 6,000 battles did it. With champions and 100 points, none of 2,100 did.

## Stretches without a point

The longest stretch of each battle, in seconds on the clock, 100 battles each:

| | middle | one in ten is over | over 2 minutes |
|---|---|---|---|
| A 4.5-second beginner on easy | 34 | 55 | none |
| on normal | 43 | 65 | none |
| on hard | 44 | 67 | none |
| A good player on easy | 68 | 124 | 10% |
| on normal | 93 | 172 | 29% |
| on hard | 100 | 187 | 35% |

- **A good player's battles have long stretches where nothing scores.** The first version to 100 had them too: 87 seconds in the middle on normal.
- **Two normal computers** both ease off against each other and go 168 seconds in the middle. No player sees those battles.

## Things to watch

- **The ready-made champion decks aren't equally strong.** Between two good players the four win 62, 31, 57 and 49% (180 battles each). The second is the weak one.
- **Extra points for a crossing favor cheap pieces.** At 3 and 6 more, a pawn is worth 7 at level 3 and a queen 15. The computer has to answer crowds first, or pawns alone beat it.
- **A rook falls to a queen** one against one. On the live version it held her.
- **Pawns and brokers hardly ever cross** between good players. They earn their cost by holding.

## What the small players can't tell you

- **Hands.** They tap exactly when they mean to. A person taps the wrong piece, misses the file and looks at the wrong side.
- **What's noticed.** They see every piece after a set delay. A person misses one in a crowd.
- **Learning.** They never adapt. A person who loses to the same thing three times finds the answer, or finds something none of these do.
- **Fun.** Whether a whistle feels tense or a comeback feels earned is for a person to say.
