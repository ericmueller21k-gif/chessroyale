# Untried ideas for catching part-time engine use in 1 v 1

Fable, Dec 1-2, for Eric's question about an untried or risky idea. Nothing here changes the product. The scripts behind every number
are in `probes/` (the sim probe ran as `packages/sim/scripts/_ideas-probe.ts`; the Lichess ones are plain Python).

## In short

The move-quality signals have hit a wall because a part-timer's moves, taken together, look like a stronger honest person's. Three
things could get past it, and each was tested cheaply. The first worked on real games and is the one to build on.

1. **How a player's time relates to their move quality** separates Lichess's marked accounts from clean ones about as well as accuracy
   does, and it is independent of accuracy. We already store each move's time.
2. **The level a player's mistakes read at** separates every part-timer in the sim from people drawn from Maia, and fails completely
   against the held-out people. One real-data run would settle which of the two real people resemble.
3. **The shape of a player's ranks** catches the "always the 2nd or 3rd choice" player 91% of the time in the sim, and does not catch
   one who picks at random among the top three.

## 1. Time against quality, each player as their own control (tested on real games; the best result)

**What it measures.** An honest person spends longest on the hardest positions and still gets them wrong more often, so their long
thinks end in worse moves than their quick ones. They answer a recapture in a fraction of their usual time, and many of their moves are
instant. Someone who consults an engine spends the time on looking it up, so their slow moves are their best ones, their recaptures are
no quicker than the rest, and they play few instant moves. All of it is measured inside one player's own games, so a strong or
improving honest player doesn't look like a cheater: their long thinks still end worse than their quick ones.

**The test.** The first 176,548 blitz games of Lichess's June 2019 file, which carry each move's clock and, for some games, the engine's
evaluation. Lichess's public API says which accounts were later marked for a violation: 375 of the 7,800 players asked about. Most of
those marks came years later, so the sharper group is the 73 who were marked and never seen after September 2019 (65 with enough
evaluated moves), against 5,844 clean players. Moves from move 9 on, with 20 seconds or more left.

| Measured per player | Clean (median) | Marked and gone (median) | How well it separates (0.5 is nothing, 1 is perfect) |
| --- | --- | --- | --- |
| Win chance lost a move (accuracy, what we score today) | 4.5 | 2.8 | 0.71 |
| Rank correlation of think time with the loss | 0.23 | 0.15 | 0.66 |
| Loss on their slowest quarter of moves minus their quicker half | 2.7 | 1.0 | 0.66 |
| Good moves among those that took 8 s or more | 49% | 63% | 0.71 |
| A recapture's time over their usual time | 0.40 | 0.58 | 0.61 |
| Moves played within a second | 8.8% | 6.5% | 0.62 |

Every timing measure pointed the way predicted. Five of them added together separate at 0.68 with no accuracy in them. At a bar 1% of
clean players cross, timing alone catches 22% of the marked group, accuracy alone 29%, and the two together 29% (at a bar 0.5% cross,
28% against accuracy's 23%). Over all 375 marked accounts everything is weaker because most weren't cheating that month (accuracy
0.61, timing 0.59), but among players of the same accuracy and rating the timing measures still separate (0.56 to 0.59), so timing is
not accuracy counted twice.

**The part-timer question.** Among players whose accuracy is ordinary (the middle three fifths), accuracy tells nothing by construction
and timing separates at 0.56; 3 of the 24 marked-and-gone players there cross the clean players' 1% bar. That is the right direction
and far too few people to claim a rate.

**How it could fool us or hurt honest players.** A cheater on a second device who paces themselves can flatten it, though pacing every
recapture and instant move is hard to keep up. Honest players with a bad connection, a slow phone or a habit of thinking on the
opponent's time have odd timing, so it should raise a watch or add to the evidence and never review on its own. Lichess's marks are for
players Lichess caught, mostly blatant ones, and cover other violations too; our pool, clocks and premoves differ.

**Next step, about a day.** Read a whole month (20 times the data), split by time control, and fit one small score on timing plus
accuracy. This also answers the report's "Clock use" section, which waits for confirmed cases of our own: Lichess's marks are a labeled
set we can use today.

## 2. The level their mistakes read at (tested in the sim; decided by real data we don't have yet)

**What it measures.** A part-timer at 1500 who wins like a 1900 still makes a 1500's mistakes on the moves they play themselves. An
honest 1900 makes a 1900's mistakes. So look only at the moves that were mistakes, where no engine was involved, find the Maia level
that fits those best, and compare it with their rating.

**The test.** 300 careers of 30 games per kind on the bank. For people drawn from Maia the mistakes read within 100 of their rating
every time. Part-timers read far below theirs: 280 below at 20% engine use from 1500 (5th to 95th percentile 80 to 380), 420 below at
30%, 560 below at 40%, and 160, 240 and 320 below from 2100. A bar at 200 would catch most 30% part-timers and no Maia person. Against
the held-out people it fails: their mistakes read anywhere from 1,100 above their rating to 700 below, because Stockfish's limited
strength doesn't err the way people do, and a bar loose enough for them catches no part-timer.

**What that means.** This is the same wall the report describes, seen from the other side: the held-out people are built like
part-timers (an engine pushed off its best move), so nothing that reads the mix of moves can pass them. Real people are somewhere
between Maia and that model. For sizing, Maia tells a 1500's move from a 1900's by 0.08 nats a move, so 30 games carry plenty.

**The deciding run, about two hours of our residents' host.** Take 200 real Lichess players with 30 or more games in a month, price
their mistakes with Maia across levels, and look at the spread of rating minus mistake level. If it is within about 150, this catches
30% part-timers. **Risk to honest players:** a fast improver or returning player makes mistakes below their new rating for a while, so
it needs the same anchoring the check already has.

## 3. The shape of their ranks (tested in the sim)

**What it measures.** People who make few mistakes also find the best move often. A player on the engine's 2nd or 3rd choice has many
moves that are good but never best. The test is the share of good-but-not-best moves against what honest players with the same share
of mistakes show.

**The test.** At a bar 0.5% of honest careers cross (held-out and Maia people together; held-out at 1500 cross it 2%), the sim's
"2nd or 3rd choice every move" player is caught 91% of the time in 30 games, against 0% today. Someone who picks at random among the
engine's top three is caught 1%, and 2nd or 3rd choice on 30% of moves 8%. So it closes the exact evasion and little beyond it.
**A side finding worth checking:** by the judge's numbers, the bank engine's 2nd and 3rd choices are mistakes 36% of the time, more
than a person's at 1500 (33%). The sim gives this player a 2300's results, which looks generous; they may gain little.

## Not tested, in order of promise

4. **Exam games.** Our residents already play in the pool. When a player is at watch, pair them more often with a resident that steers
   toward sharp positions whose full-depth answer and Maia prices are computed ahead of time, so the engine server's budget isn't
   spent. Sizing from the bank: an engine's first move tells 1.6 nats on average at 1500 and 4.5 in the most telling tenth of
   positions, and in 18% of positions a person plays it under 5% of the time. Three engine moves in such positions pass the fast
   path's bar of 11 in one game. The honest player risks nothing new, since only playing those moves counts. Whether a resident can
   steer there without playing strangely is unknown, and pairing a suspect with a bot on purpose is a design decision for Eric.
5. **Play when behind.** Honest people play worse when losing. Someone who turns the engine on when in trouble plays better. The
   judge's scores are already there; the sim's "engine when their own move is a mistake" kind is the easy version and is caught. Cheap
   to test on the same Lichess sample.
6. **Skill where an engine can't help.** Compare their 1 v 1 quality with their moves with under 10 seconds left, and with their picks
   in Crowd and boss modes, where nobody gains by cheating. My Lichess sample had too few low-clock moves per player (16 marked
   players) to say anything.
7. **Lichess's marks as training labels for everything.** Idea 1 used them for clocks. The same set can refit the move-quality bars
   on real cheaters and real honest players, which the report lists as missing. Their terms allow it (the games are CC0).
8. **How the piece is moved.** Touches, hovers and changed minds before a move. A person considers other pieces and a relayed move
   goes straight to its square. It needs new data from the board and a privacy note, so it is the furthest off.
9. **A player's style.** Research shows a person can be recognized from their moves. Engine moves would fall outside their own style.
   It needs a model per player and much more data than a new account has. Speculative.

## What I would do

Build idea 1 as watch-level evidence after the one-day fit, run idea 2's deciding test on the residents' host, and add idea 3 as a
small extra bar. Ideas 1 and 2 attack the part-timer from sides the current check doesn't use (their clock and their mistakes), and
neither depends on the engine server's budget.
