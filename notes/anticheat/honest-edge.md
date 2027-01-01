# The honest people we'd get wrong (J4, claude/anticheat-honest-edge)

**Handoff**
1. Done: the bank (12 kinds, 292 people), every finished 1 v 1 reading on 40 of them at 25 to 30 games and on 63 more at 12, the seconds readings on 12,315 and 480 people.
2. None of the 103 was flagged by today's check, `refit+move late` or `refit+move after`. That fits anything up to about 3 in 100. The one honest person over 20 to 1 on a Reader was rated by the wrong speed.
3. The two batch runs with the rest (53066477983: 210 people; 53067521141: 42) finished at 03:22Z and 03:49Z and have NOT been read yet. GitHub deletes their `report` files on January 15, 2027.
4. The key that opens every sealed file is never on a branch: one copy is on this session's machine and a sealed one is with the director (by message, 02:25Z; `backup.ts open`). Names are only on this session's machine, and nothing needs them.
5. To read them: `backup.ts people <work dir> <edge-a> <edge-b> <edge-c>`, put the key in `<work dir>/key/key.pem`, unzip each `report`, then `FITS=packages/sim/scripts/anticheat-edge/frozen.json MIN=25 USERS=1 npx tsx packages/sim/scripts/anticheat-edge/read-edge.ts <work dir> <dirs>`.
6. `frozen.json` (the ideas lane's fit) is on the branch beside this page. What else is saved, and how to rebuild what isn't: README.md, "What's saved".
7. The plan files (`packages/sim/data/anticheat-real-batch/edge-a`, `edge-b`, `edge-c`) stay: they are the games. They hold public moves, clocks and random numbers.
8. For J2's sums by kind: `SIDES_OUT` and `kinds-sum.sh`.
9. Not done: the deep check on these people, and marks looked up again later.
10. First thing to do with more people: one-speed players read as if rated by their weaker speed (below), since our 1 v 1 has one rating for every clock.

## The bank
Lichess's open database, September 2025; people no earlier run read and the fits never saw. The rules for each kind were written before any reading ran (README.md). "Clean" means not marked or closed when looked up. That isn't proof.
| Kind | How they're picked | Looked up | Marked or gone |
|---|---|---|---|
| New and strong | account under about 2 months old, 1500 to 1950 or more in the month | 236 | 38 |
| Improver | up more than 150 in 50 games | 362 | 72 |
| One speed | 400 or more better in one speed than another | 139 | 16 |
| Theory / one opening / premove | top 1% of a random pool | 63 / 60 / 63 | 7 / 3 / 9 |
| Mouse-slow / very slow / very fast | top 1% of a random pool | 61 / 61 / 62 | 6 / 4 / 6 |
| Back after a break | a year or more without a rated game (middle: about 2 years) | clean ones only | |
| Tactics | puzzle rating at least 828 above their game rating | 42 | 1 |
| Control | random | 107 | 4 |
- Of 354 strong new accounts, 130 were marked or closed by now. A flag in that kind isn't proof of a mistake.

## Which reading flags which kind: 40 people, 25 to 30 games, 1,198 sides
| Kind (8 each) | Today: watch or review | `late` | `after` | Nearest to a review: today / `late` / `after` (1 = review) | Hard moves: highest | Every move: highest |
|---|---|---|---|---|---|---|
| New and strong | 0 | 0 | 0 | 0.37 / 0.42 / 0.46 | -0.4 | -2.0 |
| Improver | 0 | 0 | 0 | 0.23 / 0.46 / 0.44 | 0.3 | -2.3 |
| One speed | 0 | 0 | 0 | 0.42 / 0.50 / 0.57 | 0.9 | -2.1 |
| One speed, rated by the weaker one | 0 | 0 | 0 | 0.51 / 0.53 / 0.68 | **3.1** | -0.1 |
| Theory (2 are past Maia's range) | 0 | 0 | 0 | 0.56 / **0.85** / 0.83 | -2.4 | -2.9 |
| Control | 0 | 0 | 0 | 0.21 / 0.26 / 0.23 | -0.8 | -2.8 |
- The guard at 4 had nothing to stop. 0 of 40 fits anything up to 9 in 100, so this shows which kind comes nearest and gives no rate.
- On J2's table at 20 games (bars set in August for 1 in 100), `mix 5+` was over for 3 of 38: two new and strong, one improver. `levels`, `refit`, `hard 5+` and `averaged` had 1 each. `added`, `weighted` and `refit 5+` had none.

**The other seven kinds: 63 people (9 each), their first 12 games.** A review needs fewer games than that, but a slow total builds up later, so this says less than the table above.
| Kind | Flagged by any of the three | Nearest: today / `late` / `after` | Hard moves: highest | Every move: highest |
|---|---|---|---|---|
| Back after a break | 0 | 0.44 / 0.49 / 0.48 | 1.4 | **1.6** |
| Back, read as if never away | 0 | 0.46 / 0.58 / 0.57 | 0.3 | 0.9 |
| Tactics | 0 | 0.34 / 0.50 / 0.49 | 0.9 | -0.4 |
| One opening | 0 | 0.25 / 0.27 / 0.32 | 0.6 | -0.9 |
| Premove (1 is past Maia's range) | 0 | 0.60 / 0.49 / 0.53 | -0.4 | -1.6 |
| Mouse-slow | 0 | 0.48 / 0.29 / 0.31 | 1.2 | -1.2 |
| Very slow | 0 | 0.26 / 0.34 / 0.32 | 0.9 | -0.9 |
| Very fast | 0 | 0.26 / 0.24 / 0.23 | 0.7 | -1.8 |
- J2's table at 10 games, all 100 inside Maia's range, bars for 1 in 100: `seconds` 5 over (3 of the 9 mouse-slow, 1 tactics, 1 very slow), `weighted` 3, `added` 2, `refit 5+` and `second 5+` 0, every other column 1. Tactics specialists are over most often: one of the 9 is over `mix`, `runs`, `added`, `averaged` and `weighted`.

## Its own kind: strong in one clock, read at another clock's rating
This is the one that matters most for us. Our 1 v 1 has one rating for every clock, from bullet to rapid, and the fair play page lists this case as never measured.
- **Seen:** 8 people who are 400 or more better in one speed, read in that speed as if rated by their weaker one. Today 0, `late` 0, `after` 0. One reads 3.1 on hard moves (over 20 to 1), and the same games read 0.9 at the right rating. They play near the best in 42.1% of moves where 36.9% is expected.
- **It's the worst case:** a real player here would be rated somewhere between their two speeds.
- **Already waiting:** 21 more such people are in batch run 53066477983, which makes 29.
- **What a rate would take:** about 300 people with nobody flagged say "under 1 in 100". This eighth of the month gave 88 clean ones with 25 games. The whole month should give about 700. Judging 300 at 30 games is about 27 hours of one core, or 8 runners (4 cores each) for about an hour.
- **How to read them like ours:** keep one rating per person over their real order of games in every speed, with our own rating step, and read each game at that rating. Then both ways of switching show: bullet first, then rapid, and the other way round.
- **Rules to try on them:** the every-move rule below, a level from games at that clock, and a wider unsure range for the first games at a new clock.

## Real theory players are not the prepared player we simulate
Weak spot 1 in the README is tested with 2 to 8 prepared moves in every game. Counting starts after the moves our opening set knows. Share of games where the first counted moves are all near the best, played (expected at their level):
| | First 4 | First 6 | First 8 |
|---|---|---|---|
| Theory | 12.9% (10.2) | 3.9% (2.9) | 0.8% (0.6) |
| One opening | 4.9% (4.4) | 1.1% (0.7) | 0.0% (0.1) |
| Tactics | 9.2% (4.3) | 3.6% (0.8) | 2.5% (0.1) |
| All 100 | 6.1% (5.9) | 1.9% (1.7) | 0.5% (0.4) |
- None of the 100 did the first 6 in more than a quarter of their games. Six prepared moves in every game at 10 games puts 78 to 98 of the 100 over every bar but the seconds and the 2nd or 3rd choice (J2's table), and we met no real person who plays like that. Keep that test as a limit; don't read it as the usual theory player.

## The rules that would stop it
| Who | What goes wrong | Rule | What it costs |
|---|---|---|---|
| Theory players | nearest to the bar on `late` and `after` | a review stands only while the every-move Reader, over all their games, is above 0 | nothing here: the same simulated engine users found (34 / 22 / 12 / 2 of 34 on `late` at 100 / 40 / 30 / 20% of moves), and of 6 honest readings past half the `late` bar 1 is left (back after a break, read as if never away) |
| Back after a break | 0.58 of the bar on `late` if read as if never away | the wider range our 1 v 1 already gives after a break: 0.49. Keep it | not measured |
| Strong in one clock, rated in another | hard moves at 3.1 | the same rule (their every-move reading was below 0), or a level from games at that clock | the same |
| Slow hands | seconds of recaptures: the slowest 5% have 43 of 612 over a bar meant for 10 in 1,000 | ask for the seconds and the person's own pace together: 3 of 612, and 7 of 12,315 of everybody | by hand on every move 1,627 of 2,000 found instead of 2,000; on 40% of moves 34 instead of 229. The times are made up |
| Very fast players | own pace alone: 19 of 118 over; `plainAnswers`: 1 of 56 over 3 | the same: both together gives 0 of 118 | the same |
| Premove-heavy | nearest group on `plainAnswers` (highest 1.3 of 3) | none needed. Counting premoves as quick answers was tried and is **dead**: it frees nobody and finds 22 instead of 69 of 480 half-the-moves users | |
- The every-move Reader alone does better still: over 3 it finds 34 / 30 / 29 / 20 of 34, and the highest honest person is at 1.6. The engine users are planted on 17 of the same people, with a second engine's best moves: a direction, not a rate.

## The seconds readings
- `plainAnswers` (decoy lane), clocks in hundredths, 480 people, 30 games: 1 over 3 (very fast, 4.0), 8 over 1. Every kind's middle is -0.5 or lower.
- Slow hands are a habit. 122 of 12,315 were over in games 1 to 12, and 24 of those again in games 13 to 24. Adding each game as if it were independent said "over 3" for 135 people (11 in 1,000); the bar for 1 in 1,000 stood at 27. Set this reading's bar by counting people.

## A clock error that's in every lane's scripts
In a tournament a player can "berserk": half the clock and no increment. We all compute think time as clock before, less clock after, plus the increment. In those games 28% of moves come out as exactly the increment (1% elsewhere), so a premove looks like a wait. It's only 56 of 14,352 games, but it made the highest `plainAnswers` reading here: 8.1, which is -1.0 with the right clock.
**Fix:** no increment when the player's first clock is at most 55% of the base. Done in this lane's files. Still to do in `anticheat-decoy/answers.ts` and `anticheat-real/` (judge, scale, slow, timing, choice, anchored). It also put some players who berserk most of their games among my "very slow" (6 of 56), "premove" (6 of 48) and "very fast" (4 of 56) people.
