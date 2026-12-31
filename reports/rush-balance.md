# Rush's balance (Dec 31, 2026)

Small players of several styles played Rush against each other and against the computer. They are measuring tools, so the numbers below say
which ways to play are too strong or too weak. They don't say what is fun.

- **Run it:** `npx tsx packages/sim/scripts/rush-balance.ts <table> [battles a pair] [setting=value ...]`. The tables are named at the top of
  that file. `SHIFT=8000000` picks other battles than the ones the numbers were tuned on, and every table here is from that run.
- **How sure:** a row against one opponent is good to about 5 points at 100 battles, 3.5 at 200 and 2.5 at 400. A "mean" is good to about 2.
- **Built on** the rules at 6fb1597df. A change to the battle, the computer or the cards needs the tables run again.

## The goals

| Goal | Now |
|---|---|
| No way to play beats all the others | Two come out on top, at 61% on average. Neither beats every other by a clear margin |
| No kind of deck over 60% | Holding and turning is at 63% here (58 and 59% in two earlier runs), the rest 47 to 56% |
| Battles of 3 to 4 minutes | Two good players: half are over by 4.1 minutes, 33% take 3 to 4, 21% go to the whistle. With a beginner: about 2.5 |
| The lead changes | 1.6 times a battle between two good players |
| A comeback from 8 behind, 1 in 5 | 14% (17 and 18% in two earlier runs) |
| No knockout in the first minute | 3% of battles between good players have someone 8 ahead at 1:00, 12 to 17% of a beginner's against easy and normal |
| Every piece worth sending | Most are. The queen, the rook and the broker are weak as a main piece |

## The computer

400 battles each: the row's wins.

| | easy | normal | hard |
|---|---|---|---|
| A beginner | 72% | 26% | 2% |
| A good player | 100% | 98% | 49% |

Normal beats easy 95% and hard beats normal 98%. In other runs a beginner won 26 to 34% against normal. Hard was meant to beat normal about
80% of the time. That doesn't fit with a beginner winning 30% against normal and a good player 50% against hard, and nothing tried brought it down.

Sending one piece over and over (60 battles each) beats normal 35% of the time at most (the jester). It beats easy 98% with the clock and 93%
with the fork. The director accepts that for easy.

## Ways to play

100 battles a pair, the row's wins.

| | mean | worst |
|---|---|---|
| Heroes (a deck of them, and it saves up for them) | 61 | 51 |
| One file, and it answers | 61 | 47 |
| Spreads out, and it answers | 53 | 48 |
| Defends | 50 | 26 |
| Good (a bit of everything) | 49 | 41 |
| Many cards, played as soon as it can | 46 | 20 |
| No cards | 30 | 24 |

## Decks

The same good player with each, 100 battles a pair.

| | mean | worst |
|---|---|---|
| Holding and turning | 63 | 56 |
| Actions | 56 | 43 |
| Ready-made | 52 | 36 |
| Low level only | 51 | 44 |
| Heroes | 48 | 37 |
| Upgrades | 47 | 36 |
| No cards | 33 | 28 |

## Pieces

Wins against a good player, 300 battles, by one who mostly sends it and by one who never does.

| | mostly | never | | mostly | never |
|---|---|---|---|---|---|
| Pawn | 43 | 58 | King | 52 | 50 |
| Passed pawn | 55 | 47 | Jester | 65 | 38 |
| Knight | 62 | 43 | Clock | 44 | 41 |
| Bishop | 44 | 57 | Hand | 45 | 33 |
| Rook | 39 | 44 | Fork | 47 | 52 |
| Queen | 39 | 52 | Broker | 33 | 51 |

The jester is the piece to watch: it's the best answer to a knight, a bishop and a queen. A price only a little higher and it no longer beats
a line of pawns, which is what it's for.

## Heroes

- One rook stops a hero with one hand behind him about 9 times in 10. No single piece stops him with two hands behind him.
- A card does. The lasso costs 2 and stops him 83% of the time by itself. Nearly any holding card and a rook stop him about 9 times in 10.
  Frost by itself doesn't.
- Heroes needed to cost more. With their tricks a deck of them won 71%. Only 5% of heroes are ever beaten, so life isn't what decides it.

## What was tried and dropped

- **A bar that fills faster past the middle** (`bar.forward`, still 0): it fed the one-file rush and did nothing for spreading out.
- **Pieces that push harder the farther they've come,** and **winning a fight takes wind:** both made sending one piece over and over win.
- **Half points for a piece that goes back home:** no clear help.
- **More mistakes for the normal computer:** they helped the spammers more than the beginner. Fewer cards for it helped the beginner alone.
- **A pricier bishop:** nothing but bishops beat normal 34% of the time at any price. The computer was answering with a pawn, which never stops
  one. It uses a jester now.
- **A cheaper queen or broker:** no better. Their trouble isn't the price.

## What the small players can't tell you

- **Hands.** They hold and let go exactly when they mean to. A person winds too long, misses the file and looks at the wrong side.
- **What's noticed.** They see every piece after a set delay. A person misses one under a hero, or in a crowd.
- **Learning.** They never adapt. A person who loses to the same thing three times finds the answer, or finds something none of these do.
- **The cards.** They play a card by a rough worth. A clever pair of cards is beyond them, so a combo could be stronger than any table here
  says. Upgrades may be better in a person's hands.
- **Fun.** Whether a hero is exciting, a whistle feels tense or a comeback feels earned is for a person to say.
