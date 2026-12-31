# Rush's balance (Dec 31, 2026)

Small players of several styles played Rush against each other and against the computer. They are measuring tools, so the numbers below say
which ways to play are too strong or too weak. They don't say what is fun.

- **Run it:** `npx tsx packages/sim/scripts/rush-balance.ts <table> [battles a pair] [setting=value ...]`. The tables are named at the top of
  that file. `SHIFT=8000000` picks other battles than the ones the numbers were tuned on, and every table here is from that run.
- **How sure:** a row against one opponent is good to about 5 points at 100 battles, 3.5 at 200, 2.5 at 400 and 2 at 800. A "mean" is good to
  about 2.
- **Built on** the rules on `claude/rush-pieces`. A change to the battle, the computer or the cards needs the tables run again.

## The goals

| Goal | Now |
|---|---|
| Every piece as a side's main one, 42 to 58% | 43 to 53%, and 42 to 55% in a last run on the finished code (the queen was 25 to 39% and the broker 29 to 33%, the knight and the jester up to 65%) |
| One piece over and over against normal, under 40% | The broker and the bishop are the most, at 24% (the broker had 20 to 30% in other runs) |
| A beginner wins 65 to 75% on easy, 25 to 35% on normal | 72% and 32% |
| A good player wins 45 to 55% on hard | 50% (49 to 51% in other runs) |
| Two good players: 3 to 4.5 minutes, at most 25% to the whistle | Half are over by 4.0 minutes, 17% go to the whistle (4.1 and 21% in another run) |
| No kind of deck over 60% | The most is upgrades at 58%. Holding and turning came down from 63 to 46% |
| No way to play beats all the others | One file that answers is at 59% and beats none by a clear margin |
| A comeback from 8 behind, 1 in 5 | 21% (16 to 20% in three other runs) |

## Pieces

Wins against a good player by one who mostly sends that piece. Before: 200 battles on the numbers at 9511fd7eb. Now: 800 battles nothing was
tuned on.

| | before | now | | before | now |
|---|---|---|---|---|---|
| Pawn | 36 | 44 | King | 56 | 46 |
| Passed pawn | 47 | 49 | Jester | 57 | 45 |
| Knight | 64 | 53 | Clock | 45 | 44 |
| Bishop | 47 | 53 | Hand | 48 | 47 |
| Rook | 47 | 43 | Fork | 44 | 43 |
| Queen | 25 | 47 | Broker | 29 | 43 |

(The before report had the queen, the rook and the broker at 39, 39 and 33% and the jester at 65%, on other battles. Most are under 50 because a
side that mostly sends one piece is easier to answer than one that sends a mix.)

In that last run, 400 other battles each, the fork and the broker were lowest at 42% and the knight highest at 55%. Those two have the least room.

**Why each one won or lost, and what changed**

- **The queen** met a jester three times in five. It turned her, and she walked home for 9 points to the other side: a third of all queens ended
  that way. Now a queen that's turned comes back by herself after 2 seconds, and nothing turns her twice. She has twice the life, hits harder and
  takes most of a bar to send. One rook still holds her, and so does another queen. Three clocks or five pawns stop her too.
- **The broker** met a fork three times in four and was zapped before its second pawn. It has more life, hits back, and makes a pawn every 2
  seconds instead of 3, and a tiny pawn lives through one zap. A tiny pawn that crosses gives no bar back any more. With it, a row of cheap
  brokers paid for itself and beat the normal computer 71 to 82% of the time.
- **The rook** died to clocks half the time. It has more life, and it no longer uses twice the wind while it shoves.
- **The jester** was the answer to a queen, a bishop and a clock at once. The queen's rule took one of those away. A turn takes less of its wind,
  so it still beats a line of pawns.
- **The knight** is slower and costs more. Price alone changed little: it was too fast to answer in time.
- **The pawn** walks faster, pushes harder and costs less. The push is what helps a line of three: price alone moved it little.
- **The clock** goes off where it stands when a stomp or a jester would have turned it. A king used to send it home for 2 points.
- **The king, hand and fork** have more life and cost less. **The bishop** is a little faster and costs about the same.

**What answers each piece** (the same bar spent on its file, or for a bishop on the file it will be on; at least 9 stops in 10)

| | stopped by |
|---|---|
| Pawn | a pawn, rook, queen, king, clock, fork, broker |
| Passed pawn | two pawns, a passed pawn, hand, fork, rook, queen, king |
| Knight | a king, four pawns, three clocks, two forks |
| Bishop | a fork, jester, king, rook, two clocks |
| Rook | nearly anything once its wind is out: it needs a hand |
| Queen | a rook, a queen, three clocks |
| King | a rook, queen, four pawns, two clocks |
| Jester | a fork, rook or clock, about half the time each as it wanders. In real battles about 9 in 10 never cross |
| Clock | a king, rook, two pawns, a fork |
| Hand | a pawn, a fork, and most others |
| Fork | a clock, rook, queen, king |
| Broker | a fork, rook, king, queen |

**One rule for lines:** only the two strongest pieces of a line push. Without it, the stronger rook and cheaper hand made one file win 74% on
average.

## The computer

400 battles each: the row's wins.

| | easy | normal | hard |
|---|---|---|---|
| A beginner | 72% | 32% | 2% |
| A good player | 100% | 99% | 50% |

Normal beats easy 90% and hard beats normal 98%. Its answers were tried one by one against each piece sent over and over, and it now uses the
ones that worked: a king for a pawn and a clock, a fork for a bishop and a broker, a hand for a passed pawn, a clock for a fork. It used to send
a pawn at a broker, which never stops one. The good small player learned the same answers.

One piece over and over, 100 battles each:

| | normal | easy | | normal | easy |
|---|---|---|---|---|---|
| Pawn | 15% | 90% | King | 10% | 76% |
| Passed pawn | 0% | 26% | Jester | 2% | 13% |
| Knight | 4% | 22% | Clock | 4% | 76% |
| Bishop | 24% | 38% | Hand | 1% | 45% |
| Rook | 0% | 0% | Fork | 4% | 80% |
| Queen | 0% | 4% | Broker | 24% | 97% |

**It opens early and keeps going.** Its first piece leaves 3 to 4.5 seconds in at every level, and after that it sends a light piece when it has
been quiet for about 4 seconds. Fewer than 1 in 100 quiet spells last over 6 seconds while its bar can pay, and the longest in 360 battles was
9.3. Before, its first piece could take 23 seconds. Those light pieces used up the bar normal needs for its forks, and a row of brokers beat it
about half the time. It now picks the wrong answer less often (14% instead of 22%), plays half as many cards, and winds most of its light pieces
too little to cross, which keeps it as easy for a beginner as it was.

## Ways to play

100 battles a pair, the row's wins.

| | mean | worst |
|---|---|---|
| One file, and it answers | 59 | 50 |
| Good (a bit of everything) | 55 | 43 |
| Defends | 54 | 35 |
| Many cards, played as soon as it can | 49 | 32 |
| Heroes (a deck of them, and it saves up for them) | 48 | 35 |
| Spreads out, and it answers | 46 | 36 |
| No cards | 39 | 31 |

## Decks

The same good player with each, 100 battles a pair.

| | mean | worst |
|---|---|---|
| Upgrades | 58 | 52 |
| Actions | 57 | 44 |
| Ready-made | 53 | 47 |
| Low level only | 51 | 45 |
| Holding and turning | 46 | 34 |
| Heroes | 46 | 35 |
| No cards | 39 | 27 |

**Two card prices moved with the pieces.** Stronger pieces made saving up for a hero a losing plan (35%), so a hero costs mostly 6 instead of 8.
Stronger pieces also made upgrades win 61%, so each costs a little more.

## What was tried and dropped

- **A clock as the good player's answer to a knight:** the knight won 84%.
- **A stronger clock, or a cheaper one, against a king:** no help until a turned clock went off.
- **A cheaper broker, or more life alone:** each made it no better as a main piece, or let a row of them beat normal.
- **Pawns with more life than a clock's burst:** they won, and the clock lost its job.
- **Three pushing in a line instead of two:** no different from all of them.
- **A pawn, a king or a clock as the computer's answer to a tiny pawn:** brokers beat normal 57 to 77%. The fork stays.
- **From the round before:** a bar that fills faster past the middle, pieces that push harder the farther they've come, winning a fight taking
  wind, and half points for a piece that goes back home. None helped.

## What the small players can't tell you

- **Hands.** They hold and let go exactly when they mean to. A person winds too long, misses the file and looks at the wrong side.
- **What's noticed.** They see every piece after a set delay. A person misses one under a hero, or in a crowd.
- **Learning.** They never adapt. A person who loses to the same thing three times finds the answer, or finds something none of these do.
- **The cards.** They play a card by a rough worth. A clever pair of cards is beyond them, so a combo could be stronger than any table here
  says. Upgrades may be better in a person's hands.
- **The queen.** They send her as often as the odds say. Whether she feels rare and scary is for a person to say.
- **Fun.** Whether a hero is exciting, a whistle feels tense or a comeback feels earned is for a person to say.
