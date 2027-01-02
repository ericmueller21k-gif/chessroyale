# 1 v 1: spikes, and an engine on 3 moves in 10

Branch claude/anticheat-spikes. Scripts and full tables: `packages/sim/scripts/anticheat-real/spikes*.ts`, `spikes-*.txt`. Newest first.
No live rule is changed.

## Step 2b (Jan 2, 00:20Z): reading each move better doesn't save spikes. Dead by the kill line.

**In short**
- **No reading gets half of the 4-games-in-5 spike users under 25 games at 1 honest person in 1,000.** The full list takes 35 to 40 games for an
  engine on it (a short list 26), and 75 to 144 for the same engines at a depth that isn't on it.
- **Even somebody who knew the exact engine and depth** would need 16 to 36 games past each game's first 8 moves, and is over 25 for 4 of the 9 Stockfish
  settings. So there's little room for any better reading.
- **A short list comes closest, and only for its own engines.** With 2 settings on the list (Stockfish 19 at 60,000, Stockfish 16 at 250,000) half are
  found in 26 games, a hair over the line, and the version left out takes over 100. The pass set beforehand needs both. A longer list matches
  honest people more often too: the bar goes from 22 to 33.
- **The deep check is better than our judge, and still far from the line:** half found in 57 to 180 games, where our judge takes over 200. A search
  three times as long adds almost nothing to it. Off the list, it and the list can't be told apart: the ranges overlap.
- **An older engine of another family (Ethereal) gets past all of them:** over 200 games by every reading.

### 1. Games until half are found, at 1 honest person in 1,000 over 100 games (range: the bar with other honest people drawn)
| Read by | Stockfish 19, 60,000 (on the list) | Stockfish 16, 250,000 (on) | Stockfish 18 phone, 1 million (on) | Stockfish 19, 300,000 (**off**) | Stockfish 16, 1 million (**off**) | Ethereal 12 (**off**) |
|---|---|---|---|---|---|---|
| Our judge as now | over 200 (97 up) | over 200 (99 up) | over 200 (97 up) | over 200 (88 up) | over 200 (88 up) | over 200 |
| The deep check as it runs today | 116 (61 to 190) | 114 (62 up) | 120 (65 up) | 85 (48 to 138) | 89 (50 to 144) | over 200 |
| The deep check, its odds fitted to its own numbers | 90 (52 to 144) | 89 (52 to 145) | 93 (56 to 155) | 68 (41 to 103) | 72 (43 to 111) | over 200 |
| Any engine on the list, counted once | 51 (29 to 101) | 53 (30 to 106) | 75 (35 to 176) | 90 (38 up) | 112 (42 up) | over 200 |
| The list, one engine at a time | 35 (22 to 57) | 36 (23 to 59) | 40 (25 to 81) | 75 (35 up) | 144 (47 up) | over 200 |
| The exact engine known (nobody has this) | 19 (15 to 24) | 16 (13 to 19) | 22 (17 to 26) | 36 (18 to 72) | 30 (15 to 38) | 19 (15 to 22) |

- The deep check has no list, so "on" and "off" mean nothing to it.
- **Within 20 games:** our judge finds 1%, the deep check 3 to 8%, the list 1 to 12%, the exact engine known 10 to 66%.
- **A whole version left out** (all its settings), read by the others: 65 to 167 games counted once, 82 to over 200 one engine at a time.
- **At 4 in 1,000:** the list one engine at a time needs 25 to 29 games on the list and 40 to 59 off it; the fitted deep check 38 to 73.

### 2. What a game adds (natural log): a spike user's, and an honest person's
| Read by | Stockfish 19, 60,000 | Stockfish 19, 300,000 (off) | Honest | Bar |
|---|---|---|---|---|
| Our judge as now | -0.02 | -0.01 | -0.54 | 17.6 |
| The deep check as it runs today / fitted | 0.11 / 0.19 | 0.15 / 0.24 | -0.46 / -0.42 | 15.3 / 17.0 |
| Any engine on the list | 0.73 | 0.54 | -0.45 | 35.1 |
| The list, one engine at a time | 0.98 | 0.59 | -0.50 | 32.8 |
| The exact engine known | 1.32 | 1.22 | -0.60 / -0.57 | 25.5 / 43.7 |

The list does close most of the gap in a game's evidence. What it can't do is keep honest people's bar down: some people match one engine or
another well above their usual for 40 games in a row.

### 3. The longer search (24 people, the same games)
| Read by | An honest game | A spike user's, Stockfish 19 | Stockfish 16 |
|---|---|---|---|
| Our judge as now | -0.52 | -0.05 | -0.04 |
| The deep check, 2 million, fitted | -0.37 | 0.20 | 0.19 |
| 6 million, fitted | -0.35 | 0.21 | 0.20 |

### 4. Honest people who prepare
- With their first 12 readable moves learned from a strong engine in every game, 600 to 940 in 1,000 would be flagged by every reading here. Our judge has the
  least (596), the list one engine at a time the most (941), the deep check 822 to 863.
- So a better reading is worse for them: it's better at seeing an engine's move, and a learned one is an engine's move.
- The theory group can't be told: only 1 of them has engine choices on file (not flagged). The others' files have no moves to ask about.

### 5. What it would cost our host
| Read by | Seconds a game past its first 8 moves | A noticed player's last 10 games | 40 games |
|---|---|---|---|
| The deep check as live (7.6 s a position) | 108 | 18 minutes | 72 minutes |
| The list (5 searches, 6.2 s a position) | 88 | 15 minutes | 59 minutes |

With 6% of honest people noticed, 1,000 players a day at 10 games each would keep the list busy about 15 hours a day on one core. Reading only
noticed players doesn't bring the games down either (38 for the best, from 35).

### 6. Could be wrong
- **The bar hangs on few people.** 24 to 32 of the 268 make the top careers, one of them 15 to 19%. Without that person the list one engine at a time
  takes 27 games, and without the top 3 it takes 22. If some of them are cheaters nobody caught, the list is better than it looks for engines on it.
  Off the list it would still miss the line.
- **Without the evening-out of repeated games** every row is far worse (the best takes 110). That step favors the idea.
- **The deep rows are rough.** The table has a deep number for 91% of the moves read, and our judge's stands in for the rest: one runner couldn't
  download its games (its 3 missing shards were run on the helper's machine) and the last was stopped at 3.5 hours. How much that matters was
  tested. On the 146 people with at least 95% of their numbers, the fitted deep check takes 64 to over 200 games over the nine
  Stockfish settings. At 86% of the moves it took 163 for Stockfish 19 at 60,000, where the table says 90. So its place moves a lot, and it's never near 25.
- On only the 11 people with 99% of their numbers, some rows fall under 25 games, our judge's among them. Eleven people can't set a bar at
  1 in 1,000, so that isn't evidence.
- **The deep rows of the table can't be remade exactly.** The 3 shards run on the helper's machine (1,778 positions) were overwritten by mistake
  after the table was made. The other readings don't use them.
- Cheaters are made from real people's games, with spikes placed at random. Somebody who picks the hard moments would be easier to see.

Scripts: `spikes-ask.ts` (the runners), `spikes-moves.ts`, tables in `spikes-moves.txt` (the second is the 146 people, `DEEP=0.95`; the third is the short list). 38,046 positions, 268 people, 10 games each.

## Step 2a (Jan 1): 3 moves in 10, and honest people read too low

**In short**
- **It can be done, as far as used people can show.** Add up light use over games, past each game's first 8 readable moves, with the bar at 12. The
  sum itself then flags under 10 in 1,000 honest people in every group, over 100 games.
- Beside version 1 as it stands, it pools about 23% of 3-in-10 users within 20 games and 52% within 40. Version 1 alone: 9% and 21%.
- **No special rule for people read too low is needed.** Reading everybody against a person 400 stronger finds fewer light users at the same honest rate.
- **Version 1 itself is over 10 in 1,000 for two small groups** in redrawn careers: players of one speed (33, range 0 to 79) and theory players
  (38, range 0 to 94). In their real order, none of the 725 was pooled.
- **Openings learned at home stay a problem, and version 1 already has it worse.** With 12 readable moves learned in every game, both pool nearly
  everybody. With 8, the sum pools 0.4 in 1,000 and version 1 pools 960.
- The groups have 8 to 55 people, so one person often makes the whole number. Used people can't settle "no group over 10".

**The sum.** For each readable move past the game's first 8: how much likelier it is from somebody with an engine on 3 moves in 10 than from a person of
their level, by version 1's own numbers. It needs no new engine time. The best total of up to 40 games in a row is held against one bar.

### 1. The sum by itself, per 1,000 honest people over 100 games (725 people, 40 careers each)
| Bar | Everybody | Improvers (55) | New (52) | New and strong (16) | One speed (15) | Theory (10) | Light users found within 10 / 20 / 40 |
|---|---|---|---|---|---|---|---|
| 8.9 | 4.0 | 12 | 2.4 | 14 | 25 | 28 | 10 / 31 / 64% |
| 10.3 | 2.4 | 7.3 | 0.5 | 11 | 17 | 7.5 | 6 / 23 / 54% |
| 11.1 | 1.2 | 5.5 | 0 | 4.7 | 10 | 2.5 | 4 / 19 / 48% |
| **12** | 0.9 | 3.6 | 0 | 4.7 | 5 | 0 | 3 / 15 / 42% |

- With other careers drawn, one speed gives 17 at a bar of 11.1 and 8 at 12. That's why 12 is proposed and not 11.1.
- The nine other groups (8 to 14 people each) are at 0 to 2.5 at every bar.

### 2. Beside version 1, which stays as it is
| | Honest per 1,000 (range) | 3 in 10, within 5 / 10 / 20 / 40 | Within 20, range | Spikes in 4 games of 5, within 20 / 40 |
|---|---|---|---|---|
| Version 1 today | 6.2 (2.1 to 11.7) | 1 / 3 / 9 / 21% | 7 to 12% | 3.1 / 5.2% |
| and the sum at 12.0 | 6.2 (2.1 to 11.0) | 2 / 5 / 23 / 52% | 20 to 26% | 3.9 / 7.7% |
| and the sum at 10.9 | 6.9 (2.8 to 11.7) | 2 / 7 / 26 / 56% | 23 to 29% | 4.2 / 8.7% |
| and the sum at 9.3 | 9.7 (4.1 to 15.9) | 3 / 9 / 33 / 63% | 30 to 36% | 5.7 / 11% |

Two careers an honest person here, so the honest column is rough. Version 1's rate is high because a career draws the same 6 to 20 games again and again.

### 3. Each group, 16 careers a person, per 1,000 (range with other people of the group; people with any such career)
| Group | Version 1 today | The sum at 12 | Either |
|---|---|---|---|
| One speed (15) | 33 (0 to 79; 3) | 8.3 (0 to 25; 1) | 42 (4 to 88; 4) |
| Theory (10) | 38 (0 to 94; 3) | 0 | 38 (0 to 88; 3) |
| Improvers (55) | 4.5 (0 to 11; 2) | 4.5 (0 to 14; 1) | 6.8 (0 to 18; 2) |
| New and strong (16) | 3.9 (0 to 12; 1) | 0 | 3.9 (0 to 12; 1) |
| New (52) | 2.4 (0 to 7; 1) | 0 | 2.4 (0 to 7; 1) |

### 4. Read against a stronger person (the 300 and the 246: 469 people)
| Read at | Bar for 4 in 1,000 | New (52) | Improvers (42) | Light users found within 10 / 20 / 40 |
|---|---|---|---|---|
| Their own level | 8.3 | 3.8 | 1.8 | 12 / 36 / 68% |
| 400 above it | 8.3 | 5.3 | 0.6 | 10 / 30 / 59% |

Maia's chances 400 up are on file for 31% of these moves only, and for none of J4's groups, so this is a weak test of the idea.

### 5. Openings learned at home, per 1,000 honest people over 100 games
Our judge's best move put on a game's first readable moves, past the public book. Nobody plays quite like this; it's the hardest case.
| Readable moves learned | The sum at 12, in every game | in 1 game of 4 | Version 1 today, in every game | in 1 game of 4 |
|---|---|---|---|---|
| The first 8 | 0.4 | 0.4 | 960 | 457 |
| The first 10 | 284 | 5.2 | 997 | 789 |
| The first 12 | 938 | 55 | 1,000 | 932 |

So the sum adds almost nobody that version 1 doesn't pool already. If version 1 is ever made gentler here, the sum has to be looked at again.

### 6. If whoever the sum flags goes to a person and not to the pool
Honest people flagged by the sum alone, a week, at 1,000 players a day. Nobody knows our games a day yet, so two guesses:
| Bar | 3 games a day each | 10 games a day each | Light users found within 20 / 40, beside version 1 |
|---|---|---|---|
| 12 | 0.2 | 0.6 | 23 / 52% |
| 9.3 | 0.7 | 2.4 | 33 / 63% |
| 8.9 | 0.8 | 2.8 | not read beside version 1 |

- Cheaters come on top. At 9.3, each 10 light users bring about 3 cases in their first 20 games and 6 in their first 40.
- So with a person looking, the bar can come down to about 9 for 1 to 3 honest cases a week, and finds about 10 points more light users.
- One speed and theory players would be most of those honest cases, so the page should say when somebody's rating comes from another speed.

### 7. A pass mark, as a proposal only
Commit before any fresh person is read: the sum at 12, cut at 8, up to 40 games in a row, beside version 1 unchanged.
1. **Honest, everybody:** at least 300 fresh people with 12 games or more, 40 careers of 100 each. The sum adds at most 2 in 1,000 to version 1.
2. **Honest, read too low:** at least 60 fresh people in all from improvers, one speed, new and strong, and prepared, with 15 or more in each. The sum
   flags at most 10 in 1,000 of each group, and nobody in their real order.
3. **Light use:** 3 moves in 10, each engine: at least 18% pooled within 20 games and 42% within 40, with version 1.
4. Any miss, and it isn't built. 60 people can only rule out a large problem. To show 10 in 1,000 in one group would take about 300 of that group.

**Could be wrong:** the bar was chosen on these people, so fresh ones will likely do a little worse. Careers redraw 6 to 20 games, and each person's
average is moved toward everybody's by the share that is luck (without that, step 1 had 23% where it now has 29%).

Scripts: `spikes-low.ts`, `spikes-read.ts` (`beside`, `groups`), tables in `spikes-low.txt`.

## Step 2b, set before anything was measured (Jan 1): can we read each move better?

A trial on used people only. Nothing here can ship: a reading that passes still has to meet fresh people once.

**The kill line (the director's).** If no reading brings spikes in 4 games of 5 under about 25 games for half of the users, at 1 honest person in 1,000 over 100 games, the idea is dead and this page says so.

**What counts as passing.** The same reading has to be under 25 games twice: for users of an engine that's on its list, and for users of a modern engine or depth that isn't. Ethereal, an engine of another family, is told beside it.

**The people.** The 268 with both engines' choices in 10 or more games, their first 10 such games each. They are the honest side and, with an engine's moves put in, the cheaters. Every reading gets the same people, games, places and draws, so they differ only in the reading. Anything fitted is fitted on one half of the people and read on the other, both ways.

**The moves.** Only those past each game's first 8 readable ones. A spike still falls anywhere in the game, so some are never seen.

**The readings**
1. Our judge as now.
2. The deep check as it runs today: one search of 2 million positions over 8 moves, full network.
3. The same search at 6 million, on 1 person in 8: what it adds to a game beside reading 2 on the same games. Too few people for a bar of its own.
4. The first choice of any engine on a list, counted once however many agree: Stockfish 19 full at 60,000 and 1 million positions, Stockfish 16 at 250,000, and the phone builds of 17.1 and 18 at 250,000 and 1 million.
5. The same list read one engine at a time over the whole run of games, as somebody mostly keeps to one engine.

**Off the list:** Stockfish 19 full at 300,000, Stockfish 16 at 1 million, and Ethereal 12. Each version on the list is also left out in turn and read by the others.

**Told beside each:** honest people who prepare (the theory group, and the first 12 readable moves learned from a strong engine), and our host's seconds for each player read, with 6% of honest people noticed.

## Step 1 (Jan 1, 17:50Z): what version 1 finds, the ceiling, three sums
**In short**
- Version 1 pools about 2% of spike users within 20 games and 4% within 40. For 3 moves in 10 it's about 9% and 19%.
- The evidence is in the games, but our judge's numbers hold little of it. With them, half of the 4-games-in-5 spike users take about 50 games to
  find at 1 honest person in 1,000. Somebody who knew the exact engine would need 8.
- Adding up light use past each game's first 8 moves finds about 2.5 times as many of the 3-in-10 users at about the same honest rate. It's worth a fresh
  read, after a look at honest people whose rating is too low. No sum tried here makes spikes good.

**Who.** Used people only: 725 honest people (11,650 games: the 114's set, J4's even half, the 300, the 246). Cheaters are 268 of them with 10 or more
games where both engines were asked. They have the engine's first choice put in, in positions they reached themselves. A spike is 2 to 8 of their own
moves in a row, anywhere past the book. Results are even, so winning never lifts a bar. "Pooled" is every check, as live.

### 1. Version 1, within 5 / 10 / 20 / 40 games
| They play | Engine | Noticed | Pooled | Pooled within 20, 95% range |
|---|---|---|---|---|
| Spikes, 4 games in 5 | Stockfish 19 | 27 / 44 / 64 / 83% | 0.1 / 0.5 / 1.6 / 3.9% | 1 to 3 |
| | Stockfish 16, phone | 28 / 45 / 66 / 83% | 0.6 / 0.7 / 2.4 / 4.1% | 1 to 4 |
| Spikes, half the games | Stockfish 19 | 18 / 35 / 54 / 73% | 0.4 / 0.6 / 1.0 / 2.0% | 0 to 2 |
| | Stockfish 16, phone | 22 / 34 / 55 / 75% | 0.1 / 0.6 / 1.0 / 2.2% | 0 to 2 |
| 3 moves in 10 | Stockfish 19 | 32 / 52 / 75 / 92% | 0.9 / 2.1 / 8.0 / 19% | 6 to 10 |
| | Stockfish 16, phone | 33 / 54 / 76 / 92% | 1.1 / 3.0 / 9.1 / 18% | 7 to 12 |
| Their own moves (725 people) | | 2.4 / 3.9 / 5.6 / 7.1% | 0 / 0 / 0.1 / 0.2% | |

- By length (4 games in 5, within 20): 2 to 4 moves 0.2 to 0.5%, 6 to 8 moves 6 to 7%.
- By place: in their first 8 own moves past the book 10 to 11%, after their first 8 readable ones 0.4 to 1.2%. Most of what it finds sits where a
  learned opening would.
- Honest people once through in their real order: 0 of 725 pooled, 59 noticed.
- **The Jan 1 table reads high.** I ran it again and got its numbers exactly (3 in 10: 5.1 / 13.2%). It draws 20 games from each person's first
  six, so one odd game keeps coming back. The same 268 people within 20 games, from their first six and then from all ten to twelve: 3 in 10
  11.8 and 9.0%, spikes 4.1 and 2.1%. Its other rows (2 clean then 1, and so on) are likely high for the same reason; I didn't measure them.
  Mine still repeat games past 10, so my 20 and 40 columns are probably a little high too.

### 2. The ceiling
Each kind's true story against the person's, in natural logs. The bar is what 1 honest person in 1,000 passes over 100 games, set on
these people's own games. "Engine known" knows the engine and its settings, which nobody does. "Our judge's numbers" is the same story with what version 1 records.

| They play | Read by | A game adds, on average | Games until half / 8 in 10 are found |
|---|---|---|---|
| Spikes, 4 games in 5 | engine known | 2.6 | 7 to 8 / 11 to 12 |
| | our judge's numbers | 0.3 | 47 to 49 / about 92 |
| Spikes, half the games | engine known | 1.5 | 14 to 16 / 21 to 23 |
| | our judge's numbers | 0.1 | over 200 |
| 3 moves in 10 | engine known | 4.6 | 4 to 5 / 6 |
| | our judge's numbers | 0.35 | 26 / 45 |

- **Said plainly:** on today's numbers, half the 4-games-in-5 spike users take about 35 to 50 games at 1 or 2 honest people in 1,000, and that counts
  every move. Spikes of 2 to 4 moves and spikes in half the games are out of reach. At 4 in 1,000 (about today's rate), half take about 31 games
  (4 in 5), 105 (half) and 18 (3 in 10).
- The "our judge's numbers" rows are a good guide and no hard limit: Maia isn't exactly right about people, so another sum can do a little better. The
  best run did (57% within 40 games at 2 in 1,000, every move counted). Only the "engine known" rows are close to a true limit.
- If Maia were exactly right about everybody, the bar would be 6.9 and half would be found in 18, 44 and 15 games. Real people need a bar of 13 to 20.
- The gap to "engine known" is in reading each move. That is where more could be won. The engine-known row is a limit, not a target.
- The bars rest on few people: 18.1 for spikes could be 13.6 to 26.3, and 13.4 for 3 in 10 could be 9.9 to 16.9.

### 3. Three sums, over up to 40 games in a row
Version 1's two-game bars go up by 1.5 to make room, and each sum gets 2 honest people in 1,000. Within 5 / 10 / 20 / 40 games, both engines together:

| | Honest per 1,000 over 100 games | Spikes, 4 in 5 | Spikes, half | 3 in 10 |
|---|---|---|---|---|
| Version 1 today (same careers) | 6.2 (2.1 to 11.7) | 0.3 / 1.1 / 3.1 / 5.2% | 0.3 / 0.6 / 1.6 / 2.4% | 1.3 / 2.7 / 9.1 / 21% |
| + best run of a game, past its first 8 | 4.8 (1.4 to 9.0) | 0.6 / 1.9 / 7.0 / 19% | 0.3 / 0.5 / 2.5 / 5.8% | 1.3 / 3.2 / 16 / 45% |
| + light use (3 in 10), past its first 8 | 4.8 (1.4 to 8.3) | 0.4 / 1.1 / 3.6 / 7.6% | 0.3 / 0.6 / 1.5 / 2.4% | 1.7 / 6.3 / 25 / 56% |
| + a run somewhere in 4 games of 5, past its first 8 | 6.9 (2.1 to 11.7) | 0.3 / 1.2 / 4.3 / 12% | 0.3 / 0.4 / 1.6 / 3.4% | 1.2 / 2.4 / 9.8 / 29% |
| Not usable: best run, every move | 4.8 | 0.9 / 5.5 / 23 / 57% | 0.3 / 1.6 / 6.1 / 16% | 1.3 / 4.6 / 32 / 76% |
| Not usable: light use, every move | 4.8 | 0.7 / 1.9 / 5.3 / 11% | 0.3 / 0.6 / 1.8 / 3.2% | 2.2 / 15 / 48 / 82% |

- **Why "every move" isn't usable:** honest people who learned their first 4 readable moves in every game are nearly all flagged (91 to 99%; the
  two-game odds alone: 7%). Past the first 4, 4 learned moves are fine and 8 flag nearly everybody. Past the first 8, both are fine (about 5 in 1,000).
- **Light use is hard on people read too low.** At 4 in 1,000 for everybody, people who know a lot of theory get 40 (10 people), one-speed players
  20 (15), new and strong 13 (16) and improvers 6 (55). The best run gets 5, 13, 3 and 2. These groups are small, but the direction is a warning.
- The checks: a person's moves (drawn by Maia's chances) put in the same places pass a bar in 0.1% at most. In real order, light use past the
  first 8 flags 0 of 725, and so does the best run.

### What could make these numbers wrong
- **Everything was chosen on the people it's measured on.** I looked at three amounts to take off the best run (0.5, 1, 1.5), at a second reading of light use
  and at three cuts. Expect less on fresh people.
- Careers repeat games. I move each person toward the average by the share that is luck. Without that, at 4 in 1,000 and alone, within 20 games: light use 23%, not
  29%; the best run on spikes 3.7%, not 9%.
- With the honest people drawn again too, light use alone finds 19 to 37% of 3 in 10 within 20 games, and the best run 5 to 13% of spikes.
- Only first choices of two modern Stockfishes. Weaker engines and 2nd or 3rd choices will be found less. Nobody past Maia's range. No deep check.

## Proposed next, waiting for the director
1. **3 in 10:** light use past each game's first 8, with a rule for people read too low worked out on used people first. Then one fresh read with its
   pass mark committed before, and improvers and prepared players in the batch.
2. **Spikes:** no more sums. Measure whether the deep check on noticed games reads each move better. Version 1 notices about 65% of the 4-in-5
   users within 20 games and 6% of honest people, so few games would need it. Not tried here, and an earlier test of the deep check found
   little gain (README, "Tried and dead"), so a small trial on used people comes first.
