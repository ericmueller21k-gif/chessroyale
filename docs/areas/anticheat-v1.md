# The anti-cheat, version 1

What happens to someone who uses an engine in ranked 1 v 1, from their first game on. This is the summary; [fairplay.md](fairplay.md) is the
full page. Every step below was seen on the real server with made-up accounts (`e2e/anticheat-v1.spec.ts`).

## The steps, in order

1. **Every game is scored.** Both players' devices score the moves and the two must agree. Our own program settles what they don't, then adds how
   likely a person at that rating is to play each move.
2. **Noticed.** One game that looks like an engine's changes nothing for the player. Our program reads their next games first, and their next
   search can take up to 30 seconds longer.
3. **Moved.** Two games in a row past the bar (or 3 to 6 past theirs) put them in the silent pool, usually before their third game.
4. **In the pool** they meet only other moved players and our practice players. Public leaderboards leave them out, and their own copy still shows
   them. They earn the same XP and coins as anyone.
5. **The prize hold.** A Weekly Cup prize won by a moved player waits, and the others are paid. Until all are paid every winner reads "Checking".
6. **The lock.** Still on an engine in the pool, past twice the usual bars: they stay until a person decides.
7. **The way out.** Pool games that read as a person's let them go: at least 4 games and 30 counted moves, 7 to 1 for a person. Their 1 v 1 record
   from before goes back.

Nothing a player can read says any of this. The test compares every answer and message the cheaters got with the honest players'.

## What acts by itself, and what waits for a person

| By itself | A person |
|---|---|
| Noticed, moved, kept apart, off the leaderboards, prize held, locked, released | Every ban, and every appeal |
| | Every Weekly Cup's sign-off: nothing is paid without it |
| | A moved player neither locked nor released after 20 read pool games, or 14 days |
| | Anyone moved by a person, or a second time within 90 days of a release |

## The numbers

On 114 real people's games with an engine's moves put in, by the two-game rule (`packages/sim/scripts/anticheat-real/`):

| They play | Noticed after 1 | Moved by game 2 | By game 4 | By game 6 |
|---|---|---|---|---|
| The best move every time, our judge's engine | 95% | 89% | 98% | 99% |
| The best move every time, Stockfish 19 | 86% | 68% | 90% | 96% |
RESULTS_HERE

The bar allows at most 1 honest pair of games in 50,000, and as many again for the longer runs.

## Its limits

- **Mixed choices** are caught later than the best move every time, and 2nd and 3rd choices alone often aren't caught within 12 games.
- **Weak or old engines, and an engine on a few moves a game,** are caught much less often. Version 1 doesn't aim at them.
- **Short, one-sided games say little.** Once a game is decided its moves stop counting for the lock and the way out, which leaves 1 to 3 a
  game. Someone moved by mistake who meets only real cheaters can stay until a person looks. Even games let them out.
- **The Weekly Cup** pairs everyone together, moved players too: only their prize is held.
- A friend who knows a moved player is ranked can see they're missing from the leaderboard.

## Which modes have what

| | 1 v 1 | 50 v 50 and raids | Squads | Weekly Cup |
|---|---|---|---|---|
| Moves read | every game | every match | every match | as 1 v 1 |
| Noticed, and the two-game rule | yes | no | no | as 1 v 1 |
| Moved by itself | yes | at the ban level | at the ban level | as 1 v 1 |
| Kept apart in the queue | yes | yes | yes | no |
| Lock and way out | yes | yes, on its own rule | yes, as 50 v 50 | no |
| Room record (a watch, for a person) | no | yes | no | no |
