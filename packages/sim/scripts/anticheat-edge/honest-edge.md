# The honest people we'd get wrong (J4, claude/anticheat-honest-edge)

**Handoff**
1. Done: the bank (12 kinds, 292 people), and every finished 1 v 1 reading on all of them at 24 to 30 games. The seconds readings are on 12,315 and 480 people.
2. Today's 1 v 1 check flags 0 of 292. `refit+move late` and `refit+move after` flag the same 1 person. One game past Maia's range makes that flag.
3. The passed-over moves (won positions, only moves, recaptures) are read for everybody (runs 53093479826 and 53098601130).
4. The 1 v 1 lane's two-game rule had its one final test on the unseen half (odd numbers) on Jan 1, 07:51Z, frozen at claude/anticheat-duel `df48284f0979`. It pools 0 of 145. **That half is now used: a changed rule needs new people.**
5. The key that opens every sealed file is never on a branch: one copy is on this session's machine and a sealed one is with the director (`backup.ts open`).
6. To read again: `backup.ts people <work dir> <edge-a> <edge-b> <edge-c>`, put the key in `<work dir>/key/key.pem`, then `FITS=packages/sim/scripts/anticheat-edge/frozen.json MIN=20 USERS=1 npx tsx packages/sim/scripts/anticheat-edge/read-edge.ts <work dir> packages/sim/data/anticheat-edge`. `IN_RANGE=1` keeps only the games inside Maia's range.
7. What is saved, and how to rebuild what isn't: README.md, "What's saved". Each person's readings, by random number: `results/people-readings.tsv`.
8. For J2's sums by kind: `SIDES_OUT` and `kinds-sum.sh`. They have not been run again on the bigger group.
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

## Which reading flags which kind: 292 people, 24 to 30 games each, 8,619 games in all
Flagged means watch or review for today's check, and a review for the other two. The two Readers can only read people in Maia's range (281 of the 292). Over 3 on a Reader is 20 to 1.
| Kind | People (past Maia's range) | Today flags | `late` flags | `after` flags | Nearest to a review: today / `late` / `after` (1 = review) | Hard moves: highest | Every move: highest |
|---|---|---|---|---|---|---|---|
| New and strong | 29 | 0 | **1** | **1** | 0.73 / **1.43** / **1.29** | 1.9 | **6.1** |
| Back after a break | 21 | 0 | 0 | 0 | 0.44 / 0.73 / 0.73 | 1.9 | -1.6 |
| Improver | 29 | 0 | 0 | 0 | 0.69 / 0.66 / 0.71 | 0.5 | -0.8 |
| One speed | 29 | 0 | 0 | 0 | 0.66 / 0.60 / 0.57 | 1.4 | 1.0 |
| Tactics | 21 | 0 | 0 | 0 | 0.44 / 0.50 / 0.49 | 0.6 | -1.4 |
| Theory | 29 (6) | 0 | 0 | 0 | 0.61 / 0.85 / 0.83 | 1.2 | -1.1 |
| One opening | 21 | 0 | 0 | 0 | 0.35 / 0.47 / 0.46 | 0.3 | -2.0 |
| Premove | 21 (3) | 0 | 0 | 0 | 0.60 / 0.51 / 0.53 | 0.6 | -1.5 |
| Mouse-slow | 21 | 0 | 0 | 0 | 0.48 / 0.44 / 0.43 | 0.5 | -1.0 |
| Very slow | 21 | 0 | 0 | 0 | 0.73 / 0.71 / 0.75 | 1.4 | -0.9 |
| Very fast | 21 (1) | 0 | 0 | 0 | 0.43 / 0.38 / 0.38 | -0.2 | -2.5 |
| Control | 29 (1) | 0 | 0 | 0 | 0.56 / 0.34 / 0.40 | 0.0 | -2.3 |
| **Everybody** | **292 (11)** | **0** | **1** | **1** | 0.73 / 1.43 / 1.29 | 1.9 | 6.1 |
| *Read another way:* one speed, rated by the weaker one | 29 | 0 | 0 | 0 | 0.78 / 0.79 / 0.83 | **3.1** | **7.9** |
| *Read another way:* back, as if never away | 21 | 0 | 0 | 0 | 0.46 / 0.73 / 0.73 | 0.7 | -1.6 |
- The nearest column leaves out the 11 people past Maia's range. Their highest is 0.57 / 0.96 / 0.98 (premove, rated about 2640), so `late` and `after` nearly flag 1 of those 11.
- **What the counts can say:** 0 of 292 fits a true rate up to about 1 in 100, and 1 of 281 up to about 1.7 in 100. A kind with 0 of 21 fits up to 13 in 100, and 0 of 29 up to 10 in 100. These are the hardest people we could find, so this is not the rate for ordinary players.
- "Honest" means not marked or closed when looked up. That isn't proof, least of all for new and strong accounts.

**The one flag (number 747212, new and strong).** Their account started at 1500 and was at about 2350 within ten games. Both `late` and `after` flag them at game 24.
| Games read | `late` | `after` | Every move |
|---|---|---|---|
| All 28 | 1.43 | 1.29 | 6.1 |
| The 23 inside Maia's range | 0.75 | 0.70 | 1.3 |
- Game 24 was played at 2383, just past the range, and adds 8.1 on every move by itself.
- We sorted people by their first game's rating, so this person counted as in range. 4 of the 281 have games past it. **Rule to try: leave out each game past Maia's range, and not only each person.** With it, `late` and `after` flag 0 of 280 (one theory player has only 10 games left and isn't counted). This rule was found on the same person it frees, so it needs new people to prove it.
- It has a cost: the same person's hard moves go from 1.9 to 3.4, over the 20 to 1 line.

**The highest honest readings, one by one** (random number, kind, rating at the first game; "weaker" means read at their weaker speed's rating)
| Reading | Highest five |
|---|---|
| Today (1 = review) | 116324 one speed, weaker, 1134: 0.78. 747212 new and strong, 1500: 0.73. 947863 very slow, 1382: 0.73. 549350 improver, 2069: 0.69. 860997 one speed, weaker, 779: 0.68 |
| `late` (1 = review) | 747212 new and strong, 1500: **1.43**. 225962 premove, 2641, past the range: 0.96. 923317 theory, 2121: 0.85. 599953 one speed, weaker, 1286: 0.79. 645392 theory, 2265: 0.78 |
| `after` (1 = review) | 747212: **1.29**. 225962: 0.98. 599953: 0.83. 923317: 0.83. 632865 new and strong, 1834: 0.81 |
| Hard moves (3 = 20 to 1) | 369893 one speed, weaker, 1261: **3.1**. 747212: 1.9. 109238 back after a break, 1804: 1.9. 371470 one speed, 1574: 1.4. 291149 very slow, 867: 1.4 |
| Every move (3 = 20 to 1) | 371470 one speed, weaker, 986: **7.9**. 747212: **6.1**. 860997 one speed, weaker, 779: **4.1**. 599953 one speed, weaker, 1286: 1.0. 371470 at their own rating, 1574: 1.0 |

**What the same readings find.** An engine's moves planted on the 89 people a second engine also read, twice each (178 tries).
| Engine on | Today | `late` | `after` | Hard moves over 3 | Every move over 3 |
|---|---|---|---|---|---|
| Every move | 174 | 176 | 176 | 176 | 176 |
| 40% of moves | 81 | 130 | 137 | 141 | 164 |
| 30% | 17 | 65 | 77 | 113 | 143 |
| 20% | 1 | 15 | 24 | 58 | 89 |
- The every-move Reader finds the most at every share, and it is also the one that most needs the right rating.

## The two-game rule on people it never saw
The rule, its numbers and what counts were frozen before the run (`two-games-unseen.ts` on that commit). It was tried on the even half first and printed what its own lane had reported. Whole output: `results/two-games-unseen-odd.txt`.
| Read how | People | Pairs of games | Pooled by two games | Pooled by three to six | Highest pair (bar 9.6) | Even half's highest |
|---|---|---|---|---|---|---|
| A. As the game reads them (this one decides) | 145 | 3,956 | **0** | **0** | -0.4 (theory) | 3.1 (improver) |
| B. Games past Maia's range read too | 146 | 4,010 | 0 | 0 | -0.4 | 3.1 |
| C. People with two ratings, at the lower one | 23 | 625 | 0 | 0 | -2.1 (one speed) | 5.2 (one speed) |
- **It meets the condition written beforehand:** at most one person in all for two games, and nobody added by three to six.
- 0 of 145 fits a true rate up to about 2 in 100 of these hard people, over about 30 games each. It can't show a rate like 1 in 1,000. The even half's 0 of 139 helped set the rule, so it doesn't count as a second test.
- 0.4% of these games are noticed, which only sends the player's next games to be read first.
- The one person `late` and `after` flag (747212) is in this half and isn't near the bar: their kind's highest pair is -1.5.
- This says nothing about how many engine users the rule finds. That is the 1 v 1 and many-engines lanes' to measure.

## The new reading (won positions): what it needed from these people
- Of these players' own moves past the book, 33% are counted, 52% were passed over as already decided, and 15% are only moves, recaptures and the like. The middle game has 8 counted moves.
- The decided moves were never searched or priced in the first read, and only moves and recaptures had scores without Maia's prices. `score-won.ts` reads them again in the 1 v 1 lane's form, leaving out lost positions. Even half: 4,301 games, 55,242 moves (42,186 won, 8,941 only moves, 3,987 recaptures, 128 that count after all). All 16,268 moves judged before came out the same. 38 have a score without its centipawns.
- Even and odd numbers by kind: new and strong 16 and 13, back 12 and 9, improver 13 and 16, one speed 15 and 14, tactics 9 and 12, theory 13 and 16, one opening 10 and 11, premove 12 and 9, mouse-slow 12 and 9, very slow 8 and 13, very fast 11 and 10, control 15 and 14. That is 146 each.

## Its own kind: strong in one clock, read at another clock's rating
This is the one that matters most for us. Our 1 v 1 has one rating for every clock, from bullet to rapid, and the fair play page lists this case as never measured.
- **Seen:** 29 people who are 400 or more better in one speed, read in that speed as if rated by their weaker one. Today, `late` and `after` flag 0. The Readers do go over 20 to 1: every move for 2 of them (7.9 and 4.1) and hard moves for 1 (3.1). At the right rating nobody is over (highest 1.4). They play near the best in 43.0% of moves where 36.8% is expected.
- **It's the worst case:** a real player here would be rated somewhere between their two speeds.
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
| Theory players | near the bar on `late` and `after` (0.85) | a review stands only while the every-move Reader, over all their games, is above 0 | no simulated engine user is lost (176 / 130 / 65 / 15 of 178 on `late` either way). Of 26 honest readings past half the `late` bar, 4 are left. **It does not free the one person flagged** (every move 6.1) |
| A new account that turns out to be past Maia's range | `late` 1.43 and `after` 1.29 | leave out each game past the range | not measured on engine users; needs new people to prove it |
| Back after a break | 0.73 of the bar on `late`, the same with and without the wider range our 1 v 1 gives after a break | none needed yet | |
| Strong in one clock, rated in another | hard moves at 3.1, every move at 7.9 and 4.1 | a level from games at that clock. The rule above can't help here, because the every-move Reader is the one that is wrong | not measured |
| Slow hands | seconds of recaptures: the slowest 5% have 43 of 612 over a bar meant for 10 in 1,000 | ask for the seconds and the person's own pace together: 3 of 612, and 7 of 12,315 of everybody | by hand on every move 1,627 of 2,000 found instead of 2,000; on 40% of moves 34 instead of 229. The times are made up |
| Very fast players | own pace alone: 19 of 118 over; `plainAnswers`: 1 of 56 over 3 | the same: both together gives 0 of 118 | the same |
| Premove-heavy | nearest group on `plainAnswers` (highest 1.3 of 3) | none needed. Counting premoves as quick answers was tried and is **dead**: it frees nobody and finds 22 instead of 69 of 480 half-the-moves users | |
- The every-move Reader alone finds more (table above), but it must not act by itself until each game is read at the right rating and only inside Maia's range: all 3 of its honest readings over 3 come from a wrong rating or a game past the range.

## The seconds readings
- `plainAnswers` (decoy lane), clocks in hundredths, 480 people, 30 games: 1 over 3 (very fast, 4.0), 8 over 1. Every kind's middle is -0.5 or lower.
- Slow hands are a habit. 122 of 12,315 were over in games 1 to 12, and 24 of those again in games 13 to 24. Adding each game as if it were independent said "over 3" for 135 people (11 in 1,000); the bar for 1 in 1,000 stood at 27. Set this reading's bar by counting people.

## A clock error that's in every lane's scripts
In a tournament a player can "berserk": half the clock and no increment. We all compute think time as clock before, less clock after, plus the increment. In those games 28% of moves come out as exactly the increment (1% elsewhere), so a premove looks like a wait. It's only 56 of 14,352 games, but it made the highest `plainAnswers` reading here: 8.1, which is -1.0 with the right clock.
**Fix:** no increment when the player's first clock is at most 55% of the base. Done in this lane's files. Still to do in `anticheat-decoy/answers.ts` and `anticheat-real/` (judge, scale, slow, timing, choice, anchored). It also put some players who berserk most of their games among my "very slow" (6 of 56), "premove" (6 of 48) and "very fast" (4 of 56) people.
