# A whole season: every rule at once, over 90 days

Branch `claude/anticheat-season`; `packages/sim/scripts/fairplay-season-sim.ts`, tables `fairplay-season-report.ts`. Newest first. Everything here is simulated. No live rule is changed.

## Jan 1: the crowd's deep check (50 v 50, raids and Squads share 500 searches a day)

**Condition for every row with a fix: one search a position must be as good as today's one for every 8 legal moves. This sim can't tell. The cost helper checks it on real games.**

**1. What decides the cost is how many real people share a room.** Searches a day per 1,000 players with no limit (3% engine users, about 1.3 matches a player a day, last 30 of 90 days; ranges over both kinds of honest player and 1 or 2 seeds):

| | 100 real people in a room | 20 | 4 |
|---|---|---|---|
| Today | 39,000 to 49,000 | 42,000 to 52,000 | not run |
| A position read once a match, kept for everyone in it | 2,300 to 2,800 | 8,300 to 9,500 | not run |
| + one search a position | 460 to 570 | 1,700 to 1,900 | not run |
| + the fairer review (`reviews.md`) | 320 to 450 | 1,100 to 1,300 | 4,100 to 4,500 |
| + the cheaper watch: on watch, only matches scoring 2 or more | 270 to 350 | 490 to 670 | not run |

- At 3 matches a day the fourth row is 820 to 910, 2,600 to 2,700 and 10,100 to 10,600.
- Squads has small teams, so the last column is the nearest guide to it. I can't simulate Squads itself. 1 v 1 and the Weekly Cup are read on our own host, outside the 500.
- The share of engine users hardly matters (today, full rooms: 41,600 at 1%, 44,900 at 10%, seed 1). Nearly all the reading is on honest people.

**2. At 500 a day with 5,000 players** (60 days, 3% engine users, human-like honest players, rooms of 20, nobody deciding reviews):

| | Every-move users out by 3 / 5 / 10 matches | Middle | Part-time users out | Honest pooled |
|---|---|---|---|---|
| Today (1 seed, 55 every-move users) | 7 / 9 / 27% | 41 | 0% | 0 of 4,852 |
| Every fix but the cheaper watch (3 seeds, 170) | 41 / 63 / 95% | 4 | 17% | 0 of 14,556 |
| **With the cheaper watch** (3 seeds, 172) | 41 / 76 / 98% | 4 | 17% | 0 |
| The same with today's reading order (3 seeds, 172) | 38 / 74 / 95% | 4 | 13% | 1 |

- **The cheaper watch: yes.**
- **"The two highest-scoring matches first": not needed.** With the other fixes in, it's within chance of today's order. (The second and third rows use it.)
- **Money alone is a poor fix:** under today's rules, 8,000 searches a day for 1,000 players still took a middle of 3 matches (one run, 12 such users, before the 15-minute limit below was modeled).
- **The next limit is players a run.** The check runs every 15 minutes and reads at most 8 players. With every fix in, that binds before the 500 does. 40 a run showed no clear gain yet.

## Jan 1: full seasons, both modes (first look, one seed, 2,000 players, 3% engine users)

Each cell: human-like honest players / Stockfish-like ones.

| | Today | Everything together |
|---|---|---|
| 1 v 1 games against someone using an engine, per 100 honest games | 0.6 / 0.7 | 0.9 / 0.6 |
| 50 v 50 matches with an engine user in the last 8, per 100 | 17 / 16 | 26 / 19 |
| Every-move users out within 90 days | 24 / 21 of 24 | 23 / 23 of 24 |
| Part-time users out within 90 days | 23 / 22 of 36 | 12 / 14 of 36 |
| Honest players ever in review | 16.5 / 28.5% | 0.1 / 0.2% |
| Honest players ever pooled | 0.1 / 9% | 0.1 / 11% |
| An honest pooled player's 1 v 1 games inside, middle | 15 (one player) / 29 | 5 (two players) / 18 |
| Honest players locked | 0 / 0 | 0 / 0 |
| Cases reaching a person a day (honest) | 5.8 (5.4) / 11.8 (11.4) | 0.2 (0) / 1.4 (1.2) |
| In the pool on a day | 1.3 / 29 | 1.4 / 23 |
| Pool games against a practice bot | 89 / 33% | 94 / 37% |
| A pooled search's wait | about 65 s (a bot comes) | about 65 s |
| 1 v 1 sides asked of the host a day (588 read) | 2,630 / 3,380 | 2,770 / 3,440 |

"Everything together": the 1 v 1 lane's 4-game way out and new lock, the fairer review, both search fixes, the cheaper watch, the two highest matches first.

**With nobody deciding cases, everything together is better on every line here, except that the pool is fuller** (human-like, one seed, 24 every-move and 36 part-time users):

| | Today | Everything together |
|---|---|---|
| 1 v 1 games against someone using an engine, per 100 | 0.9 | 0.8 |
| 50 v 50 matches with an engine user in the last 8, per 100 | 43 | 23 |
| Every-move users out | 16 of 24 | 23 of 24 |
| Part-time users out | 9 of 36 | 18 of 36 |
| Honest players ever in review | 14% | 0.1% |
| Honest players ever pooled | 2 | 0 |
| Cases nobody has read, last day | 316 | 39 |
| In the pool on a day | 18 | 26 |

- **With a person, today's rules look better on part-time users** (23 against 12 of 36), but only because my simulated person is always right: 27 of the 47 caught (22 of 43 with Stockfish-like players) were banned straight from review by that person. A real one would read about 13 honest cases for each engine user's.
- **Runs of 2 to 8 moves are hardly found:** 1 of 8 out with everything together and nobody deciding, 0 of 8 with a person. That's Eric's top priority among part-time users, so it needs the crowd's record or the case readers.
- **The 9 and 11% pooled** are the Stockfish-like players, the high end. Of 5,125 real people the 1 v 1 check reviewed 3 over 30 games (`reports/anticheat-real.md`).
- **The same two with nobody deciding cases** are running now; that is the fair comparison for a system that runs by itself.
- **The 1 v 1 host is short too:** about 4 to 5 times more sides get a place in the queue than one processor reads, at 2,000 players. Many are new accounts and fast risers that lapse after 3 days. Not split by kind yet.

## Eric's question on the way out (3, 4, 6 or 8 games, then a person)

Not answered yet here. One hint: with the 4-game way out (and every other change), Stockfish-like honest players spent a middle of 18 games and 6 days inside, against 29 games and 12 days today. The evidence sets the pace, not the 4. The full comparison is in the GitHub runs, which the director starts after the pause. The 1 v 1 lane's own table on real games is in `duel.md`.

## How far to trust the sim

- **Checked against the server's own code.** Four small seasons (150 players each, 12 days, 20% engine users) replayed through the real functions: 596 of 600 players had the same status at every step, and the crowd's searches agree to within 3 in about 5,900. The 4 look like ties in the reading order, since my matches end at the same instant; I haven't traced them.
- **The replay found three mistakes of mine, fixed:** a 1 v 1 game with no move past the book took a place in the 10-game window (the pool sim had it too); the crowd's reading was done in one go where the server reads in small runs; and the 15-minute schedule was missing.
- **Honest people are played two ways, and neither is a real person.** "Stockfish-like" reads more like an engine than people do, so it's the high end. "Human-like" picks as Maia does, the model the 1 v 1 check compares with, so it flatters that check. Honest rates come from real people's games, never from here.
- **Assumptions:** six in ten players are there on day 0, the rest join over the season. About 2 ranked 1 v 1 games and 1.3 crowd matches a day. In full seasons half the engine users cheat in both modes and a quarter in each alone; in the crowd-only runs all do. Once pooled, a third use the engine more, a third the same, a third stop. A person decides 10 cases a day, always rightly, from the next day on. No reports, and nobody banned comes back. Preparation is modeled in 1 v 1 only, as known theory the check leaves out.

## Ready to open?

It would have to be true that part-time users are found without a person reading hundreds of honest cases, that the crowd's deep check keeps up with its players, and that real people's games show the honest rate holds with every rule on at once. The second is close, if one search proves as good. The first and the third aren't there yet.
