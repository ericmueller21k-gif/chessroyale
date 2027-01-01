# An engine on every move, from its first game (work in progress)

Measures how soon the 1 v 1 check can notice and act on somebody who plays an engine's move every time, with honest people beside them.
All scripts read `judge.ts`'s cache (`packages/sim/data/anticheat-real/<month>/`, never committed) and print rates only.
Run each with `ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/<file>`.

| File | What it does |
|---|---|
| `first-games.ts <i> 3` | Every counted move's odds, a game at a time: own play, prepared openings, planted engine users |
| `first-read.ts one` | Step 1: today's rule after 1 to 5 games, by rating, and why it misses |
| `first-rule.ts` | Other ways to price a move and other bars: set on half of the people, counted on the other half (`GUARD=4`) |
| `first-deep.ts <slot> <slots> <people>` | The deep check over every move after the book in two games, won positions too; `near <games>` reads honest games closest to an engine's |
| `first-other.ts <slot> <slots>` | The same games with the small network as the cheater's engine, and a device's numbers in won positions |
| `first-won.ts <slot> <slots> <games>` | Honest people's won and lost positions, which `judge.ts` passes over: our judge with centipawns, and Maia |
| `two-games-rule.ts` | The rule's tables: engines left out of the fit, three bars, learned openings, hard kinds, one game, by rating, and J5's plain rule |
| `two-games.ts`, `two-games-read.ts` | The two-game rule, on J5's engines (`DATA`), J4's even half (`EDGE`) and the July people |
| `first-deep-read.ts` | The evidence after one and two games, by which moves are read |

## The reading being tried

- **Moves:** every move after the book where the best is above 3%. That takes in only moves, recaptures and won positions (best at 97% or more).
- **Scores a position:** the judge at its usual budget, top 8, and the move played if it's outside them. In a won position the winning
  chance is flat, so rank by centipawns and put mates first.
- **Maia:** at the game's `level`, her 20 likeliest moves. Outside them: half of what's left.
- **A move's evidence:** `log(0.05 + 0.95 * engine / max(0.05, person))`. `engine` is how often an engine plays a move of this rank
  (1, 2, 3, lower) with this lead for the best (under 1, 3, 8 points, more), apart for won positions; `person` is Maia's chance of that move.
- **Bars:** two, for one game and for two in a row, set on one half of the honest people and counted on the other. Not settled yet.

## Eric's two-game rule (Jan 1)

1. About 10 moves in a row that are 80 to 90% an engine's (its first choice, or a top 3 losing almost nothing), anywhere in the game: that
   player is watched from then on.
2. For a watched player every move counts for the rest of that game and all of the next, in won and lost positions too, and our server's
   second look goes to them first.
3. Everybody else keeps today's stop once a game is decided. Won positions count toward the trigger (the director).
4. Two games in a row like that: the silent pool, by itself, before the third game.

The director's decisions: the pool rests on the odds over both games, and the trigger only says who our server looks at first. First
numbers, on today's counted moves alone: `two-games-first.txt`. With won positions: `two-games-rule.txt` (won positions ranked by
centipawns) and `two-games-rule-order.txt` (by the judge's own list, which phones already send; `GAME=order`).
