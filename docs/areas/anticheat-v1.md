# The anti-cheat, version 1

What happens to someone who uses an engine in ranked 1 v 1. Each step was seen on the real server with made-up accounts
(`e2e/anticheat-v1.spec.ts`). The full page: [fairplay.md](fairplay.md).

## The steps, in order

1. **Every game is scored** by both players' devices, and our own program settles what they don't agree on, and checks
   2 of each player's moves in the rest. It then adds how likely a person at that rating is to play each move.
2. **Noticed.** One game that looks like an engine's changes nothing for the player. Our program reads their next games first, and their next
   search can take up to 30 seconds longer.
3. **Moved.** Two games in a row past the bar (or 3 to 6 past theirs) put them in the silent pool, as early as before their third game.
4. **In the pool** they meet only other moved players and our practice players. Public leaderboards leave them out, and their own copy still shows
   them. XP and coins stay the same.
5. **The prize hold.** A moved player's Weekly Cup prize waits while the others are paid. Until all are paid every winner reads "Checking".
6. **The lock.** Still on an engine in the pool, past twice the usual bars: they stay until a person decides.
7. **The way out.** Pool games that read as a person's, by 7 to 1, let them go with their old 1 v 1 record back: after 5 games at the soonest, and
   15 counted moves with no game that leans to an engine, or 30.

Nothing a player can read says any of this. The test compares every answer and message the cheaters got with the honest players'.

## What waits for a person

Every step above happens by itself. These wait for a person: every ban (but a new account made to get around one) and every appeal; every
Weekly Cup's sign-off, as nothing is paid without it; a moved player neither locked nor released after 20 read pool games or 14 days ("Needs
you" lists them); anyone moved by a person, or moved again within 90 days of a release.

## The numbers

On 114 real people's games with an engine's moves put in (the first row is fairplay.md's, by the first reading alone; the rest is
`packages/sim/scripts/anticheat-real/two-games-mixed.txt`, Stockfish 19, by both):

| They play | Noticed after 1 | Moved by game 2 | By game 4 | By game 6 |
|---|---|---|---|---|
| The best move every time, our judge's engine | 95% | 89% | 98% | 99% |
| The best move every time | 87% | 68% | 90% | 97% |
| The best move half the time, else the 2nd or 3rd | 78% | 44% | 74% | 90% |
| Any of the top 3 | 76% | 40% | 71% | 88% |
| Only the 2nd or 3rd choice | 71% | 38% | 70% | 87% |

Each game is read twice: once for someone who always plays the best move, and once for someone who mixes in the 2nd and 3rd. Past either bar they're
moved. Together they move about 4 honest people in 1,000 by mistake over 100 games each, perhaps twice that. Older checks run beside them.

## Its limits

- **Weak or old engines, and an engine on a few moves a game,** are caught much less often. Someone who mixes choices is seldom locked.
- **Short, one-sided games say little:** 1 to 3 moves each for the lock and the way out. In the one test on unread people, of
  the 21 likeliest to be moved by mistake 95% were out within 10 pool games and all within 20; on half-length games, 76% and 93%. Hardly any improvers
  were in it, and nobody prepared or titled. Made-up players were slower under the rule before (22 of 97 within 10) and haven't been run since.
- **Someone on an engine for 3 moves in 10** is seldom moved at all. Once moved, about half are out within 20 pool games: 54%, and 47% before.
- **An honest player can be noticed** after about 1 game in 130 (both readings together), mostly games where few of their moves can be read.
- **The Weekly Cup** pairs moved players with everyone, and a friend can see that a moved player is missing from the leaderboard.

## Which modes have what

| | 1 v 1 | 50 v 50 and raids | Squads | Weekly Cup |
|---|---|---|---|---|
| Moves read | every game | every match | every match | as 1 v 1 |
| Noticed, and the two-game rule | yes | no | no | as 1 v 1 |
| Moved by itself | yes | at the ban level | at the ban level | as 1 v 1 |
| Kept apart in the queue | yes | yes | yes | no |
| Lock and way out | yes | yes, on its own rule | yes, as 50 v 50 | no |
| Room record (a watch, for a person) | no | yes | no | no |
