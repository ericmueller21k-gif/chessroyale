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
| `two-games-raw.ts`, `two-games-live.ts` | The game's own rule (anticheat `duel-odds.ts`) on the raw records: who it pools, its bars, kinds of honest people (`.txt` beside it) |
| `two-games-runs.ts` | Runs of 2 to 6 games: what each costs honest people read below their strength, and how long each engine's users last (`.txt`) |
| `two-games-results.ts` | A strong player at a speed where their rating is still low, and what lifting the bar by their results does (`.txt`) |
| `two-games-pool.ts` | The silent pool for honest people read 1.25 and 1.5 times too low, and for engine users: locked and let out (`.txt`) |
| `two-games-mixed-ask.ts`, `two-games-mixed.ts` | Cheaters who mix in the engine's 2nd and 3rd choices: both engines' real choices, and who the rule pools (`.txt` both readings, `-alone.txt` the first alone) |
| `two-games-second.ts`, `two-games-joint.ts` | The second reading's fit and bars, and what honest people pay for both together (`.txt`) |
| `two-games-mix-pool.ts` | The same cheaters once in the silent pool: how many a release lets out, with and without the second reading (`.txt`) |
| `two-games-way-out.ts` | Why everybody leaves the pool faster than the wrongly pooled do in the pool simulation (`.txt`) |
| `two-games-release.ts` | Options for the release that read what the two-game rule reads: honest people let out, and cheaters |
| `way-out-gaps.ts` | The way out by the rating gap, in the pool simulation with real games' lengths |
| `way-out-level.ts` | The way out by the level their pool games are read at, in the pool simulation (`.txt`) |
| `release-options.ts` | The release options the three scripts above share, and what comes of a release |
| `WAY-OUT-PASS.md` | The release option and its pass mark for unread people, agreed before the run |
| `way-out-unseen.ts` | That run: the engines' choices, a check for gaps, the one read, and each line of the page, pass or fail |
| `two-games-mix-unseen.ts` | The second reading on 300 unseen people, its pass mark written first |
| `two-games-unseen.ts` | J4's unseen half, once, on the frozen numbers; what counts is written at its top |
| `first-deep-read.ts` | The evidence after one and two games, by which moves are read |

## The reading being tried

- **Moves:** every move after the book where the best is above 3%. That takes in only moves, recaptures and won positions (best at 97% or more).
- **Scores a position:** the judge at its usual budget, top 8, and the move played if it's outside them. In a won position the winning
  chance is flat, so rank by centipawns and put mates first.
- **Maia:** at the game's `level`, her 20 likeliest moves; a move outside them has no chance (`floor` stands in).
- **A move's evidence:** `log(0.05 + 0.95 * engine / max(0.05, person))`. `engine` is how often an engine plays a move at this place (1, 2, 3,
  4 to 5, lower) with this lead for the best (under 1, 3, 8 points, more), apart for won positions, ties sharing; `person` is Maia's chance.
- **Bars:** settings `FAIRPLAY.duel.odds.bars`. What the game does with them, the final table and its limits: `docs/areas/fairplay.md`.

## Where the numbers come from

All with `GAME=order` (the judge's own list, which phones already send). `two-games-rule.txt` is the same by centipawns, for comparison.
Bars come from 835 honest people: J4's even half, July's, and J5's people as they played. Engines are left out of the fit in
`two-games-rule-order.txt`; the live rule's fit has met all eight. A trigger of "10 moves in a row" was tried and dropped: the odds notice sooner.
