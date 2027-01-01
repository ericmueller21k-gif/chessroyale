# Beyond the moves: what else can speak about a careful cheater

Helper B. Branch `claude/anticheat-beyond-moves`, scripts in `packages/sim/scripts/anticheat-beyond/`. Everything here was measured on simulated players and public Lichess games (August 2026). Nothing is live.

**The question.** Somebody passes every move through an engine and picks moves a strong person would play. Their moves look right for the strength they act. What else gives them away?

## Handoff
- Done: the examiner (dropped), two speeds, seconds left, which moves people pick, quick moves, recaptures for helper C, what the act earns, the design below, the FAQ draft agreed with helper A.
- The quick-move Reader is written (`quick-reader.ts`) and tried on real people. It isn't wired in. J1's full file takes it with `trial: true` (kept, out of the sum, off the page).
- **Built (Jan 1, 01:57Z, in review, logged only):** the residents' program prices each quick move at a level 800 lower too and the side keeps the number. About 1 second of our host more a side, never more than 5. Nothing is logged until the program on the host is updated. Next: read our own honest players in the log before it counts for anything.
- Next: J6's time for copying by hand, then a logged run on our own players.
- The caches aren't in git. Each script's top comment says how to rebuild them.

## What works, strongest first

### 1. The moves people pick when they move fast (real people)
- In blitz and rapid games, with over a minute left, people make about 10 moves a game within 3 seconds (9.6 at 1400, 11.5 at 2200). We assume that's too fast to copy a position into an engine by hand and back, so those moves are the player's own. Nobody has timed it yet: the bench (J6) should.
- 120 real 1400s and 120 real 2200s, 24 quick moves each: 0.336 a move apart. Honest 2200s differ from each other by 0.062 beyond luck (range 0.016 to 0.087).
- **At 24 quick moves (2 to 3 ordinary games), 73 of 120 real 1400s are past the mark that none of the 120 real 2200s passed,** and 93 of 120 past the mark two of them passed. Nothing in the game changes. (The first 60 and 60 said 52 of 60. That was a lucky half.)
- It takes about 35 moves, so 3 to 4 games, until half the 1400s are past a mark 1 in 1,000 2200s would pass (range 22 to 75).
- As odds, after allowing for honest people's differences: none of 120 2200s reached 20 to 1 at 24 moves, and 44 of 120 1400s did.
- Real 1600s against real 2400s work as well: 0.381 a move apart (700 moves each), about 24 moves if 2400s differ as much as 2200s do.
- **The live check's generous level is safe here.** It reads a 2200 as 2320. The same 60 honest 2200s, read that way, moved a little toward the weaker player (middle -3.4 to -2.8), and still none reached 20 to 1.
- **Never moving fast shows too, in blitz.** Honest people make 52 to 57% of these moves within 3 seconds (middle person). Of 3,507 blitz players with 60 or more such moves, one was under 5% and two under 10%. Rapid is weaker: 8 of 1,432 were under 5% and 28 under 10%, so there it's only a hint.
- **It needs a big gap.** Real 1800s and 2200s are only 0.107 a move apart (700 moves each): 82 moves by luck alone, and no number of moves is enough at 1 in 1,000 if honest people differ as much as we measured (0.062). Between those two it can only add a little to a sum.
- **What it can't see:** a program that plays by itself, or an engine shown on the player's own screen, can answer fast with good moves. This is about people who copy by hand.
- **What it needs to run:** the chance Maia gives the played move at their level and 800 below, for quick moves only: at most 2 questions of 74 ms a move, so about 4 seconds for 24 moves. I read every quick move past the opening, recaptures and decided positions too. Reading only the moves the live check counts would leave fewer, and that isn't measured.
- **Before it may count:** our own players' times. Lichess's clocks and board aren't ours, and a phone is slower than a mouse.

### 2. Which moves people pick at all (real people)
- Maia, our model of how people play, gives each move a chance at 1400 and at 2200. The reading is how much better the move fits the weaker player.
- 90 real 1400s and 90 real 2200s, 24 moves each: 0.366 a move apart.
- **Honest people of one rating barely differ beyond luck:** 0.047 a move for the 2200s (the range runs from 0 to 0.084).
- It takes about 28 moves until half the 1400s are past a mark that 1 in 1,000 2200s would pass. At the worst end of that range it takes 47.
- At 24 moves, 49 of 90 1400s are past the mark no 2200 passed, and 66 of 90 past the mark one 2200 passed.
- This says who chose the move. When every move comes through the engine it reads the act, so it needs moves the player made alone.

### 3. The same person at two speeds (real people)
- 8,016 clean players and 155 marked ones. Honest people's strengths at two speeds differ by about 100 to 130 points beyond luck, up to 187 from rapid to bullet, and more games don't shrink that. So only a large gap can count.
- Blitz over bullet, 20 games each, 1,446 clean players: 10.4 in 1,000 have a gap of 400 or more, and 2.8 in 1,000 a gap of 500 or more.
- At about 1 in 1,000 honest people, it would see 88% of 1600s acting 2400, 45% of 1600s acting 2200 and 3% of 2000s acting 2200.
- It's a reason to look. It can't decide anything alone, and it says nothing about somebody who plays one speed.

### 4. Asking for a few very fast games (simulated from real people's spread)
See "A look at the top" below.

## What doesn't work, or only helps another reading
- **Steering (the examiner).** Our program picks sound, likely moves that lead to positions where a person and an engine user answer differently. Such positions become 1.3 to 1.7 times as telling, but whole games (16 to 34 a cell) gave no gain we can tell from luck, and honest players were cleared no sooner. The bolder version also made honest players lose more a move (9.9 points against 6.7, 17 games). Dropped.
- **Points lost in a hurry.** 185,571 games. People do play worse with seconds left (a 2200 loses 6.5 points a move at 2 s or less, 3.5 with over a minute), but real 1400s and 2200s lose nearly the same then. Over 400 bursts of three moves wouldn't separate them. Which move they pick does.
- **Trading on purpose, for helper C's reading.** A program that prefers trades forces about 1.5 times as many plain recaptures. In 50 simulated games a kind it was 2.4 a game against 1.6, and honest players' scores didn't fall. Real 2200s play 2.0 a game in blitz, so about 3 a game is a fair guess. That one is alive, as part of helper C's reading.

## Something to fix before trusting positions that are very telling
Real 2200s (166 clean people, 3,104 moves) stray from Maia's model more in the most telling positions: 0.33 against 0.16 in the least telling ones. A check that leans on the most telling positions leans on the model's mistakes too. On average the live 1 v 1 check stays safe on these people.

## What the act earns (simulated)
- About 45% of people who act 2400 reach the top tiers within 200 games. Nobody acting 2200 did.
- The Weekly Cup pays more: acting 2400 wins a field of 32 in 53 to 82% of tries, and a field of 100 in 24 to 60%.
- What bounds it today: every Cup prize is held until a person signs the event off, and a ban takes the prize back before that.

## A look at the top (a proposal for Eric, not built)
**When.** Only when a prize is already held or a top place is at stake, and only when the free readings above leave a real doubt. The aim is that most people are never asked.

**Is it worth building? Not now.** A person already signs off every Cup prize, and the Cup's own games hold quick moves that finding 1 can read without asking anybody anything. On points alone the look stops a 1600 and lets 60% of 2000s through. It's worth having only for the case where a reviewer still has a real doubt and too few quick moves to read. So: first the quick moves beside each held prize, and this only if reviewers keep ending up unsure.

**What the player sees.** "You're playing for a prize, so we ask for five one-minute games against our program. You can play them any time in the next 7 days. They don't change your rating." The same words go to everybody who's asked. They don't accuse, and they don't say what we look at.

**What it asks.** Five one-minute games against our program, set 500 points under the player's own blitz strength. 3.5 points of 5 passes, and there are two tries.

| | Passes |
| --- | --- |
| Honest player who plays at 2400 | 99.6% |
| Real 1600 acting 2400 | 1.9% |
| Real 2000 acting 2400 | 60% |

These are simulated from how far real people's two speeds differ. The games also give 100 or more fast moves that finding 1 can read, which should help with a 1600 who got lucky. It probably won't tell a 2000 from a 2400: real 1800s and 2200s were already too close. Neither is measured yet.

**Who it would be unfair to, and the way out.** A disability, a slow phone, a bad line, or somebody who never plays fast. They can ask for a person instead, with no reason needed: a longer game at their usual speed, watched by a person, or a review of their games. Failing never bans anybody and takes nothing by itself. It sends the prize to a person's review.

**What it costs.** About 15 minutes of a player's time and almost no server time. Our program should run on our server for these games, so nobody can tamper with it. A person's time is spent on those who fail (about 1 honest player in 250, simulated) and on those who ask for a person, which we can't estimate.

**What it can't do.** A program that plays by itself, without a person copying moves, passes the points. Only its moves and times could show it.

**Eric's to decide:** whether a prize may ask for anything at all, and the words.

## The FAQ answer (agreed in substance with helper A, for Eric)
**What if somebody cheats carefully?**
"Careful cheating is harder to spot, and we won't catch all of it. We look in several ways and over many games, because a pattern can show up over time that one game would hide. Our checks can limit an account by themselves. Only a person can ban one."

Helper A's wording with the director's last two sentences. Helper A found one kind of actor that doesn't stand out at all, so the answer doesn't promise that time catches everybody.

## Limits to keep in mind
- "Moves needed" is an estimate from averages and spreads. 120 people can't show a rate of 1 in 1,000 directly.
- The move-choice samples don't leave out accounts Lichess has marked since. The two-speeds and real-2200 ones do.
- Simulated games ran shorter than real ones (15 counted moves against 18.5), so "games needed" from them run a little high.
- No real person who copies moves by hand is in any of this. The bench (J6) is the way to get some.
