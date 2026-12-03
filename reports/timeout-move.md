# The timeout move (Dec 2-3, 2026)

Eric, Dec 2: when your time runs out, the move played for you should be "a move that ... doesn't lose you the game, but it
shouldn't be like a top engine move", the same in every mode, and "it's better to just do nothing and let your time go to 0" is
the bug. The rule: `TIMEOUT_MOVE` in settings.ts, `timeoutMove` in packages/chess/src/timeout-move.ts;
docs/decisions/2026-12-02-timeout-move.md and 2026-12-03-timeout-move-floor.md (#1183's review fixes).

## Move by move (Dec 3, the review's fixes)

`npx tsx packages/sim/scripts/timeout-move-sim.ts 24 1 4`: 1,547 positions from 24 games between bot-lobby bots (BOT_LOBBY's
ratings, mean 1150), plies 6 to 70. At each, Stockfish at the judge's nodes scores its top 8, as the judge does, and each rule's
move is drawn there; any move outside the top 8 a rule plays is scored the same way. "Loses 6+": the move costs 6 points or more
against the best. "Spoils the game": the best keeps 0.3 or more, this move leaves under 0.2. "Throws a win": the best keeps 0.75
or more, this move leaves under 0.5. "Gives away 15+" counts passing up a piece the other side hung.

| The move played | Mean loss (points) | Median loss | Loses 6+ | Gives away 15+ | Leaves a piece | Spoils the game | Throws a win | The engine's best | One of its top 3 |
|---|---|---|---|---|---|---|---|---|---|
| **the timeout move (shipped: skip 3, 6 to 15 points, kept within 10, drop at most 30)** | **3.3** | **0.0** | **20.4%** | **4.7%** | **0.0%** | **0.0%** | **0.2%** | **12.7%** | **29.0%** |
| the timeout move, no floor (minLoss 0) | 3.0 | 0.0 | 16.7% | 4.7% | 0.0% | 0.0% | 0.2% | 12.7% | 29.0% |
| the timeout move, 8 to 15 points | 3.3 | 0.0 | 20.4% | 4.7% | 0.0% | 0.0% | 0.2% | 12.7% | 29.0% |
| the timeout move, 6 to 20 points | 3.4 | 0.0 | 20.4% | 5.7% | 0.0% | 0.0% | 0.2% | 12.7% | 29.0% |
| the timeout move, kept within 15 (keepMargin 15) | 3.6 | 0.0 | 22.5% | 4.7% | 0.0% | 0.4% | 0.3% | 11.7% | 27.6% |
| the timeout move, any drop (maxDrop 100: the Dec 2 rule's keeping) | 3.9 | 0.0 | 21.5% | 5.9% | 0.0% | 0.0% | 0.8% | 12.0% | 27.5% |
| the judge also scoring 6 safe moves outside its top 8 (a follow-up, not built) | 4.3 | 0.0 | 30.0% | 6.2% | 0.0% | 0.0% | 0.1% | 10.5% | 24.4% |
| the band, else a safe move outside the top 8 | 14.5 | 2.5 | 44.3% | 23.9% | 8.7% | 13.3% | 7.8% | 1.4% | 5.2% |
| a safe move outside the top 8 | 17.9 | 2.5 | 44.0% | 34.6% | 9.4% | 19.0% | 8.9% | 1.4% | 2.4% |
| **the timeout move without numbers (Squads: the recapture, else a safe move)** | **8.8** | **0.0** | **28.5%** | **19.6%** | **0.0%** | **8.3%** | **2.9%** | **18.3%** | **37.5%** |
| the timeout move without numbers, no recapture (Dec 2) | 9.8 | 0.0 | 30.2% | 21.3% | 0.0% | 9.7% | 3.5% | 15.4% | 33.2% |
| old: Dash's flag (top 4) | 3.5 | 0.0 | 12.3% | 7.2% | 7.8% | 3.4% | 0.6% | 25.1% | 76.5% |
| old: 50 v 50's miss (top 5) | 4.4 | 0.0 | 15.1% | 9.5% | 8.5% | 4.0% | 0.9% | 19.7% | 61.2% |
| old: any legal move (Squads) | 21.0 | 1.4 | 41.2% | 35.0% | 29.9% | 24.1% | 11.8% | 4.5% | 11.2% |
| a player of 900 | 6.1 | 0.0 | 19.7% | 13.2% | 12.2% | 5.7% | 1.8% | 16.6% | 41.2% |
| a player of 1150 (the bot lobby's mean) | 4.8 | 0.0 | 17.4% | 10.7% | 11.6% | 4.4% | 1.0% | 18.2% | 43.4% |
| a player of 1500 | 3.3 | 0.0 | 14.0% | 7.2% | 10.8% | 2.3% | 0.3% | 20.4% | 47.3% |

(The Dec 2 rule, on the same positions with 3 engines: mean 3.5, 15+ in 5.9%, spoils 0%, the engine's best 12.0%, a top-3 move
27.5%. The medians are 0 because most positions are decided or quiet, where the judge's top moves all score the same.)

## What it says

- **The floor costs something every time it can, and never loses the game.** A timed-out move now costs 6 points or more 20.4% of
  the time, more often than a 900 player's own move (19.7%) or a 1150 player's (17.4%), with nothing spoiled and no piece left.
- **The mean can't pass a 900 player's from the judge's top 8.** Its top 8 rarely hold a move that loses 6 or more: the floor moved
  the mean only from 3.0 to 3.3, and a floor of 8 or a cap of 20 changes it by 0.1 at most. A player's mean (6.1 at 900) is carried
  by blunders: 13.2% give away 15 or more and 12.2% leave a piece, which the timeout move never does. Reaching past the top 8 by the
  exchange check alone lifts the mean to 14.5 or more but spoils 13% of games, which "doesn't lose you the game" rules out.
- **The follow-up that would get closest:** the judge also scoring a few safe moves outside its top 8 on a turn nobody picked. The
  rule as shipped over them: mean 4.3, 6+ in 30%, nothing spoiled. It needs the score job (the protocol) to carry them, so it's left
  to the director.
- **Keeping the game.** Its own margin (10) keeps spoils at 0; the cap's 15 would spoil 0.4%. The drop cap (30, unless the best
  takes material) cut thrown wins from 0.8% to 0.2% (a drop of up to 30 from a best of 0.75 to 0.8, or a hung piece passed up).
- **Never a top engine move unless forced.** The engine's best 12.7% (Dash's old flag 25%, 50 v 50's old miss 20%), only where no
  move below the top keeps the game; a top-3 move 29% (62-77% before).
- **Squads** (no engine): the recapture rule cuts spoils from 9.7% to 8.3% and 15+ from 21.3% to 19.6%. The rest is what a move
  chosen without an engine costs.

## Dash: one player, the scrambled moves timed out against played

`npx tsx packages/sim/scripts/boss-sim.ts raid dash 30 3 0 <tag> '{"alone":true,"tier":1400,"scrambled":"flag"|"play"}'`: Boss alone,
one bot of 1150 against Dash at 1150 (tier 1400, −250), on Boss alone's clock. `flag`: every scrambled move runs out of time, so
each is the timeout move; `play`: every scrambled move is the bot's own pick. Rows: `reports/boss-sim/raid-tmoveAlone*.jsonl`.

| Scrambled moves | Battles | Player wins / draws / Dash wins | Crowd moves | Scrambled moves a battle | Their mean loss | Lose 6+ |
|---|---|---|---|---|---|---|
| all timed out (the timeout move) | 30 | 0 / 1 / 29 | 37.3 | 3.8 | 1.3 | 9.6% |
| all played (the bot's own pick) | 30 | 0 / 0 / 30 | 35.6 | 3.5 | 1.9 | 7.5% |

It can't tell them apart: Dash wins nearly every battle either way, and by the time Time Scramble comes (about move 20) most
positions are lost, where every move scores about the same. The Dec 2 report's battle claim (the raid's 50 bots, always timing out
against playing) is dropped for the same reason: both arms lost almost every battle. The move-by-move table carries the comparison.
