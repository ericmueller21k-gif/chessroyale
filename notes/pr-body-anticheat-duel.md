**Lane: full** (fair play).

Three rules of HunChess AntiCheat for ranked 1 v 1, each approved by the director:

1. **The guard.** A review stands only if the moves past each game's first four counted ones point to an engine by themselves, at 55 to 1. Otherwise it is a watch. Knowing a prepared line by heart isn't cheating.
2. **The way out of the pool.** Either frees a player: their pool games say a person, by 7 to 1, over at least 4 games and 30 moves and read below watch together; or, as before, their newest ten long games read clean together.
3. **A person after 20 pool games.** Neither locked nor released: one line in the log, and the player joins the "a person decides" list. Nothing changes for the player.

The lock's bars are unchanged; it reads the review level, so the guard holds there too. The review's fixes are in: nobody waits in the pool on a game the deep check gave up on, and a freed player leaves the 1 v 1 tab and the digest at once.

**Player-visible changes: none.** The admin page and the digest name the 20 games.

Honest real players reviewed: 0 of 576, with the guard and without it. The pool simulation (six draws of 600 players, 21 days; locked honest players: 0):

| Honest players out | Within 10 pool games | Within 20 | Within 40 |
|---|---|---|---|
| Before | 0 of 86 | 3 of 68 | 45 of 53 |
| This PR | 22 of 97 | 35 of 86 | 65 of 72 |

Engine users who kept using one in the pool were freed 1 time in 39 (before: 0 of 38). Not met yet: "out in 3 to 4 games". Lighter use than 30% isn't measured yet. The guard was picked looking at all these players, so new people have to confirm it.

**Changed checks (old → new)**
- `decide.test.ts`: release after ten solid games → on enough games that say a person, or ten long ones clean; short games passed over → they count; "switches it off once pooled" → gone (out by the ten long games, not the sums); the lock's planted move → past the first four. New: who played these games, a prepared opening, a partial user stays, below watch together, the 4-game minimum.
- `duel-fairplay.test.ts`: four new checks of the guard. None removed.
- `fairplay-duel-detection.test.ts`: release after exactly 10 games → 4 to 20; games four days apart → nine; the short-games check → the look after 20 games; the slow total's moves → past the first four. New: read again when the deep check gives up or has nothing to read, never asked for again, off the tab and digest at once.
- `engine-pool.test.ts`: the heading and digest line name the games too. New: somebody listed for their games comes first and reads "20 games".

No check guarding one of Eric's standing rules changed. Run here: typecheck; core, anti-cheat, server and sim unit tests (5,028 passed). No e2e yet.
