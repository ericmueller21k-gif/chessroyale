# Birdie's calibration: the Train and the Fall (Nov 23, 2026)

Birdie (id `birdie`; docs/decisions/2026-11-23-birdie-rules.md, 2026-11-23-birdie-fall.md). **The Train:** warned for the crowd's 2nd
move, then every 3rd; a piece left on the warned line is smashed as his turn begins, the king left there ends the battle. **The Fall:**
once, when he's lost 9 points of material; Armored Birdie after it (no train).

## Run A (one run, as the brief asks)

`npx tsx packages/sim/scripts/boss-sim.ts raid birdie 8 <seed> 0 birdieA<seed>`, four processes side by side (seeds 11 to 14); a crowd of
bots, the boss at tier 1600 − 250 = 1350, as every boss's raid run. Rows: `reports/boss-sim/raid-birdieA*.jsonl` (their `lostAtFall` is
the stored meter, a turn stale: the script now logs it as his fall counts it, the capture that brought it included).

| Battles | Crowd wins / draws / boss wins | Crowd score | Crowd moves (median) | Warnings a battle | Rides a battle | Smashed | Spared | Train wins | Falls |
|---|---|---|---|---|---|---|---|---|---|
| 32 | 0 / 1 / 31 | **0.02** (± 0.02) | 19.5 | 6.0 | 3.5 | 97 (76 pawns, 9 knights, 6 bishops, 4 rooks, 2 queens) | 0 | 15 | 4 (after crowd moves 7, 10, 15, 31) |

Warned: pawns 101, king 35, knights 21, bishops 15, rooks 13, queens 6.

## What it says

- **His score sits with the pack's hard end:** the crowd's 0.02 is Chandy's shipped run D (0.02); Don Dough 0.05, the plain boss 0.10,
  Dash 0.15, Puddles 0.17 (reports/chandy-sim.md). The offset stays −250.
- **The train wins are mostly the bots, not the rule.** Replaying a battle (seed 14) with the judge's numbers printed at each warning:
  by his third warning the position was already lost to the engine (every move 0), so leaving the piece scored the same as saving it
  and the bots picked at random; the same with the king warned, which a player reading "Move your king!" moves. His first warning there
  hit a pawn whose only move hung it anyway (b3–b4 against the f8 bishop): the rule asks for a piece that can move, not a safe square.
  Battles are short (19.5 moves, Chandy's 43) for that reason: decided ones end on the train instead of the mate.
- **The fall comes late or not at all** against a crowd this weak (he loses little): 4 battles in 32. Eric's playtests are the real
  check; `fallLost`, `trainFrom`, `trainEvery` and his offset are in `BOSS_POWERS.birdie` and `BOSS_ROSTER`.

## Run D (Dec 14): the softer train

Eric, Dec 13: "I think Birdie does his normal move too much ... it's like a bit too strong" (docs/decisions/2026-12-14-birdie-train-softer.md).
Now: `trainEvery` 7 (was 5 since Nov 25, 3 in run A), a third of the warnings on a line with none of your pieces (`emptyLineChance`),
and only a piece with a legal move off the line. Since run A his saved piece's ride also rides (a miss, Nov 24) and Armored Birdie keeps
the train every 3rd turn (Nov 23); the Nov 25 change had no run. The same command and seeds as run A, tag `birdieD`:
`npx tsx packages/sim/scripts/boss-sim.ts raid birdie 8 <seed> 0 birdieD<seed>`, seeds 11 to 14. Rows: `reports/boss-sim/raid-birdieD*.jsonl`
(each warning and ride now logs `empty`).

| Run | Battles | Crowd wins / draws / boss wins | Crowd score | Crowd moves (median) | Warnings a battle (empty) | Smashed (per 10 crowd moves) | Train wins | Falls |
|---|---|---|---|---|---|---|---|---|
| A (Nov 23) | 32 | 0 / 1 / 31 | 0.02 (± 0.02) | 19.5 | 6.0 (0) | 97 (1.39) | 15 | 4 |
| **D (Dec 14)** | 32 | 0 / 1 / 31 | **0.02** (± 0.02) | **28.5** | 5.9 (1.9) | **44 (0.44)** | **10** | 16 |

Per 1,000 crowd moves, warned and smashed: pawns 145 and 109 → 52 and 29; knights 30 and 13 → 17 and 3; bishops 22 and 9 → 12 and 4;
rooks 19 and 6 → 9 and 3; queens 9 and 3 → 13 and 5; kings warned 50 → 23 (train wins 15 → 10). Piece warnings saved: 72 of 126.

- **The crowd's score didn't move:** this crowd of bots loses to him either way (0.02, the floor). What moved is how much his train
  takes: a third as many smashes for each crowd move, a third fewer train wins, and battles half again as long, decided on the board
  more often than by the train.
- **His fall comes more often** (16 battles in 32, was 4): the battles last long enough for his material or the danger line to bring it.
  After it, Armored Birdie warns every 3rd turn (2.8 warnings per 10 crowd moves, 1.5 before) but smashes about as much as before it (0.50
  per 10 crowd moves, 0.42 before): the crowd saves more of them. `armoredTrainEvery` stays 3.
- **Queens are warned more often, per move, than in run A** (13 per 1,000 crowd moves, was 9; 5 smashed, was 2). File-bound pawns no
  longer qualify, so his pick lands on the other pieces more, and the longer battles reach the open middlegame where a queen stands alone on
  a line. Every warned queen had a legal move off the line; the bots left 5 of 13 there (their random stumbles, or every escape hanging
  it). If Eric still meets a queen with no good escape, the next step is a safe square for the escape (an off-line move to a square none of
  his pieces attack), which the brief left out on purpose.
