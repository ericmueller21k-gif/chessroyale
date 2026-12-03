# The timeout move (Dec 2-3, 2026)

Eric, Dec 2: when your time runs out, the move played for you should be "a move that ... doesn't lose you the game, but it
shouldn't be like a top engine move", the same in every mode, so that letting your time run out is never the better play.
The rule: `TIMEOUT_MOVE` in settings.ts, `timeoutMove` in packages/chess/src/timeout-move.ts;
docs/decisions/2026-12-02-timeout-move.md.

## Move by move

`npx tsx packages/sim/scripts/timeout-move-sim.ts 24 1 3`: 1,547 positions from 24 games between bot-lobby bots (BOT_LOBBY's
ratings, mean 1150), plies 6 to 70. At each, Stockfish at the judge's nodes scores its top 8, as the judge does, and each rule's
move is drawn there. "Spoils the game": the best move keeps 0.3 or more, this one leaves under 0.2. "Gives away 15+" counts passing
up a piece the other side hung.

| The move played | Mean loss (points) | Gives away 15+ | Leaves a piece | Spoils the game | The engine's best | One of its top 3 |
|---|---|---|---|---|---|---|
| **the timeout move (shipped: skip 3, cap 10, level 0.5)** | **3.5** | **5.9%** | **0.0%** | **0.0%** | **12.0%** | **27.5%** |
| the timeout move, cap 5 | 2.9 | 5.8% | 0.0% | 0.0% | 14.6% | 30.6% |
| the timeout move, cap 20 | 4.3 | 10.0% | 0.0% | 0.7% | 10.1% | 24.8% |
| the timeout move without numbers (Squads) | 9.8 | 21.3% | 0.0% | 9.6% | 15.4% | 33.2% |
| old: Dash's flag (top 4) | 3.5 | 7.2% | 7.8% | 3.4% | 25.1% | 76.5% |
| old: 50 v 50's miss (top 5) | 4.4 | 9.5% | 8.5% | 4.0% | 19.7% | 61.2% |
| old: any legal move (Squads) | 21.0 | 34.9% | 29.9% | 23.9% | 4.5% | 11.2% |
| a player of 900 | 6.1 | 13.2% | 12.2% | 5.7% | 16.6% | 41.2% |
| a player of 1150 (the bot lobby's mean) | 4.8 | 10.7% | 11.6% | 4.4% | 18.2% | 43.4% |
| a player of 1500 | 3.3 | 7.2% | 10.8% | 2.3% | 20.4% | 47.3% |

Two earlier versions, same positions (24 games; 30 for the first):
- **Within the cap or the weakest safe top move** (the first draft): 1.5 points, but the engine's best 15% of the time. A loss
  cap against the best rules out every quiet move when the other side has hung a piece, so it took the piece for you.
- **Within the cap, else the least-bad safe move below the top** (the brief's order as written): 6.3 points, but it spoiled the
  game 5.0% of the time. It can't tell a hung piece from a recapture you need, and it skipped the recapture. The shipped rule adds
  the level check (`level`: that fallback must keep the expected score within `lossCap` of the best's or 0.5, whichever is lower).

## A whole battle: Dash, always timing out against playing

`npx tsx packages/sim/scripts/boss-sim.ts raid dash 10 2 0 <tag> [patch]` (the raid's 50 bots against Dash at the usual −250;
`{"flagAll":true}`: every crowd move runs out of time, so every one is his flag, the timeout move). `reports/boss-sim/raid-tmove*.jsonl`.

| The crowd | Battles | Crowd wins / draws / boss wins | Crowd score | Crowd moves |
|---|---|---|---|---|
| plays its own picks (0.4 flags a battle) | 9 | 0 / 1 / 8 | 0.06 | 48.7 |
| always times out (shipped rule) | 10 | 0 / 0 / 10 | 0.00 | 43.4 |
| always times out (the brief's order as written) | 10 | 0 / 1 / 9 | 0.05 | 37.1 |

## What it says

- **Never a top engine move unless forced.** The engine's best drops from 25% (Dash's old flag) and 20% (50 v 50's old miss) to
  12%, only where no safe move below the top keeps the game (a recapture you need, the only safe square). A top-3 move drops from 62-77% to 28%.
- **Never loses you the game.** No piece left to be taken and nothing spoiled, where the old rules left a piece 8% of the time and
  any legal move (Squads) 30%.
- **Doing nothing never wins more than playing.** Always timing out against Dash lost every battle, and sooner than the crowd
  playing its own picks. The raid's 50-bot crowd is stronger than one player, though. Move by move the timeout move (3.5) gives
  away less on average than a 1150 player (4.8), because it never blunders: a player who blunders one move in ten does worse on
  average than the timeout move. Every move that is safe has that property, so the only way to make it costlier is a bigger loss
  each time: `lossCap` 20 gives 4.3 and spoils 0.7%. Eric's "doesn't lose you the game" decided this one.
- **Squads** has no engine at that moment, so its timeout move is any move that leaves nothing to be taken and allows no mate in
  one: 9.8 points against 21.0 for any legal move, and never a piece left (30% before).
