**Lane: full** (fair play). Please add the `full-e2e` label for its last run.

## What changed

Three rules of HunChess AntiCheat for ranked 1 v 1, each approved by the director:

1. **The guard.** A review stands only if the moves past each game's first four counted ones point to an engine by themselves, at 55 to 1, with the hard moments also counted apart. Otherwise it is a watch. Knowing a prepared line by heart isn't cheating.
2. **The way out of the pool.** Either of two frees a player: their pool games say a person, by 7 to 1, over at least 4 games and 30 moves and read below watch together (short games count for the moves they have); or, as before, their newest ten long games read clean together. The second is its own commit, so it can be taken back alone.
3. **A person after 20 pool games.** Neither locked nor released after 20 read games: one line in the log, and the player joins the page's and the digest's "a person decides" list. Nothing changes for the player.

The lock's bars are unchanged. It reads the review level, so the guard holds there too, and it can only lock fewer. A new lock comes in its own PR, after the deep check's numbers.

**Player-visible changes: none.** The admin page's pool tab and the digest name the 20 games.

## How it was measured

On real players' public games, with an engine's moves planted in some of them (`packages/sim/scripts/anticheat-real/`).

- Honest players reviewed: 0 of 576, with the guard and without it.
- The pool simulation, six draws of 600 players over 21 days, honest players with no prepared opening. Locked: 0 in every run.

| Way out | Out within 10 pool games | Within 20 | Within 40 |
|---|---|---|---|
| Before | 0 of 86 | 3 of 68 | 45 of 53 |
| The new one alone | 23 of 86 | 35 of 76 | 41 of 64 |
| Either (this PR) | 22 of 97 | 35 of 86 | 65 of 72 |

Engine users who kept using one in the pool were freed 1 time in 39 (before: 0 of 38).

**The guard was picked looking at both halves of the players**, so these aren't a fresh test of it. J8 confirms it on new people from June.

## Changed checks (old → new)

- `decide.test.ts`: release after ten solid games → after enough games and moves that say a person, or ten long games clean together; short games passed over → short games count, but a few moves a game say too little; "switches it off once pooled gets out after the clean games" → covered by the release on a person's games; the lock-reads-ten-games check plants its move past the guard's first four (was the first move). New: what some games say about who played them, a prepared opening in every pool game, a partial engine user stays pooled, ten long games clean together release whatever the sums say.
- `duel-fairplay.test.ts`: four new checks of the guard. None removed.
- `fairplay-duel-detection.test.ts`: release after exactly 10 games → within 20, at least 4; games four days apart → nine days apart; the short-games check → replaced by the look after 20 games; the slow total's engine moves are planted past the guard's first four.
- `engine-pool.test.ts`: the "a person decides" heading and digest line name the games as well as the days.

No check guarding one of Eric's standing rules changed.

Run here: typecheck; the core, anti-cheat, server and sim unit tests on this commit (5,016 passed). No e2e yet.

Area page: `docs/areas/fairplay.md`.
