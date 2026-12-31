# Rush's balance (Dec 31, 2026)

Small players of several styles played Rush against each other and against the computer. They are measuring tools, so the numbers below say
which ways to play are too strong or too weak. They don't say what is fun.

- **Run it:** `npx tsx packages/sim/scripts/rush-balance.ts <table> [battles a pair] [setting=value ...]`. The tables are named at the top of
  that file. `SHIFT=8000000` picks other battles than the ones the numbers were tuned on, and every table here is from that run.
- **How sure:** a row against one opponent is good to about 5 points at 100 battles, 3.5 at 200 and 2.5 at 400. A "mean" is good to about 2.
- **Built on** tap to send: a tap sends a piece for one fixed cost with one full wind. The tables from the holding game are in this file's
  history. A change to the battle, the computer or the cards needs the tables run again.

## The goals

| Goal | Now |
|---|---|
| Every piece as a side's main one, 42 to 58% | 42 to 52% for ten of the twelve. **The pawn and the bishop miss it, at 38%** |
| One piece over and over against normal, under 40% | The fork is the most, at 36%, then the passed pawn at 31% |
| A beginner wins 65 to 75% on easy, 25 to 35% on normal | 75% and 31% |
| A good player wins about half on hard | 54% |
| Two good players: 3 to 4.5 minutes, at most 25% to the whistle | Half are over by 3.2 minutes, 5% go to the whistle |
| Any two the same: 3 minutes or more | Hard against itself 3.3 minutes. **Easy and normal against themselves miss it, at 2.2 and 2.4** |
| A beginner's battles: 3 minutes or more | **Missed:** half are over by 1.7 to 1.8 minutes at every level |
| No kind of deck over 60% | The most is upgrades at 56% |
| No way to play beats all the others | **Missed, by a little:** defending wins 54% or more against each |
| A comeback from 8 behind, 1 in 5 | 22% |

**What would make a beginner's battles longer** (100 battles each): first to 31 instead of 21 makes them 2.4 to 2.6 minutes, but two good players
then take 4.5 and a third of their battles go to the whistle. A meter that fills a fifth slower makes them 1.9 to 2.2, and the levels need tuning
again. Neither is in: the score to win is the director's call.

## Pieces

| | cost of 10 | main piece, wins | | cost of 10 | main piece, wins |
|---|---|---|---|---|---|
| Pawn | 1 | 38 | King | 7 | 52 |
| Passed pawn | 1 | 43 | Jester | 2 | 45 |
| Knight | 3.5 | 44 | Clock | 2 | 43 |
| Bishop | 2.5 | 38 | Hand | 1 | 43 |
| Rook | 8 | 45 | Fork | 2.5 | 44 |
| Queen | 9 | 49 | Broker | 3 | 42 |

Wins against a good player by one who mostly sends that piece, 400 battles nothing was tuned on. They are nearly all under 50 because a side
that leans on one piece loses to a side that mixes them. The pieces are within 14 points of each other.

**Is there always something worth tapping?** Yes. A good player's meter can pay for a piece 94% of the time, and for four or more kinds 75% of
the time. When it can't, the longest wait for a pawn is 1.9 seconds. Good players tap about 20 times a minute and beginners about 16.

**Is saving for a queen a real choice?** Yes. She costs 9 of 10, which takes about 10 seconds to save from a starting meter of 4. A side that
saves for her again and again wins 49%, more than any piece but the king. A good player who mixes sends one about every other battle.

**What answers each piece** (sent about a second later on its file, or for a bishop on the file it will be on; it stops at least 8 in 10)

| | stopped by |
|---|---|
| Pawn | a pawn, clock, fork, broker, king, rook, queen |
| Passed pawn | nearly any piece sent at once, and nothing alone sent 3 seconds late |
| Knight | a king or three pawns |
| Bishop | a pawn, jester, fork, broker or two hands, on the right file |
| Rook | a broker, five pawns, three forks, four clocks |
| Queen | a rook, five pawns, three forks or brokers, four clocks or jesters |
| King | a clock, fork, broker, five pawns, three jesters |
| Jester | a king (85%). A clock stops about half. In real battles three in four never cross |
| Clock | a pawn, hand, fork |
| Hand | a pawn, a hand, a passed pawn, a clock, a fork |
| Fork | a clock, a rook, a queen |
| Broker | a pawn, a fork, a rook |

**The jester has only one clean answer,** short of the two every piece should have.

## The computer

300 battles each: the row's wins.

| | easy | normal | hard |
|---|---|---|---|
| A beginner | 75% | 31% | 8% |
| A good player | 99% | 94% | 54% |

Normal beats easy 85% and hard beats normal 93%.

One piece over and over, 80 battles each:

| | normal | easy | | normal | easy |
|---|---|---|---|---|---|
| Pawn | 24% | 68% | King | 0% | 4% |
| Passed pawn | 31% | 98% | Jester | 13% | 18% |
| Knight | 11% | 43% | Clock | 0% | 35% |
| Bishop | 21% | 56% | Hand | 0% | 78% |
| Rook | 15% | 60% | Fork | 36% | 54% |
| Queen | 6% | 24% | Broker | 15% | 38% |

**It opens early and keeps going.** Its first piece leaves about 3.3 seconds in at every level, 4.1 at the latest. On normal and hard about 1
quiet spell in 100 lasts over 6 seconds while its meter can pay. On easy 3 in 10 do, nearly all of them 6.3 to 6.5 seconds. The longest in 360
battles was 13.9. It can't tease with half-wound pieces any more, so what keeps normal beatable is that it picks the wrong answer more often
(40% instead of 14%) and rests longer between attacks.

## Ways to play

80 battles a pair, the row's wins.

| | mean | worst |
|---|---|---|
| Defends | 66 | 54 |
| Good (a bit of everything) | 58 | 41 |
| No cards | 55 | 31 |
| Heroes (a deck of them, and it saves up for them) | 54 | 38 |
| One file, and it answers | 51 | 40 |
| Spreads out, and it answers | 41 | 23 |
| Many cards, played as soon as it can | 25 | 20 |

**Two things to watch.** Defending wins against everyone, though only 59% against a good player. And playing every card the moment it can be paid
for is now a losing habit, because a tap on a piece is always there for the same meter.

## Decks

The same good player with each, 100 battles a pair.

| | mean | worst |
|---|---|---|
| Upgrades | 56 | 44 |
| Holding and turning | 54 | 36 |
| Ready-made | 53 | 48 |
| Heroes | 51 | 38 |
| Low level only | 49 | 37 |
| Actions | 48 | 41 |
| No cards | 39 | 29 |

**Card prices moved with the pieces.** A hero costs mostly 7, because at 6 a deck of them won 65%. An action costs about a third less than what it
does is worth, because at full price a deck of them won 36%. A card that sends pieces costs about what the taps would.

## What was tried and dropped

- **A fork at 2 of 10:** it shut out pawns and brokers, and forks alone beat normal every time. At 2.5 it does neither.
- **A clock at 1.5:** clocks alone beat normal about half the time.
- **A knight at 4:** too pricey a piece to lean on (33 to 40%).
- **Pawns with more life than a clock's burst takes:** the clock lost its job.
- **A jester that turns knights in mid-hop:** knights fell to 21%. A knight with a hop left now goes over a jester, and one with none is turned.
- **A tougher fork as the answer to everything:** every runner lost, down to 26%.

## What the small players can't tell you

- **Hands.** They tap exactly when they mean to. A person taps the wrong piece, misses the file and looks at the wrong side.
- **What's noticed.** They see every piece after a set delay. A person misses one under a hero, or in a crowd.
- **Learning.** They never adapt. A person who loses to the same thing three times finds the answer, or finds something none of these do.
- **The cards.** They play a card by a rough worth. A clever pair of cards is beyond them, so a combo could be stronger than any table here
  says. Upgrades may be better in a person's hands.
- **The queen.** They send her as often as the odds say. Whether she feels rare and scary is for a person to say.
- **Fun.** Whether a hero is exciting, a whistle feels tense or a comeback feels earned is for a person to say.
