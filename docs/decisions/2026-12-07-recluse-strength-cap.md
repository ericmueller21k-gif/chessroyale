# The Hidden Boss's strength in phase 2 online, capped (Dec 7, 2026)

Eric, Dec 6: "I don't think it should play over like 3,000 no matter what... anything beyond like 3,000 level play is just excessive
and gonna be impossible for 4 players to beat. I'd almost say around 2,500 to 2,750 strength should be his average in these matches,
because the difficult part comes from the timer and losing hearts. But keep his current strength in the code as an option ...
Hopefully that'll help with the computation, make him think faster."

## What changed

`RECLUSE_ONLINE.strength` picks one of two presets in `RECLUSE_ONLINE.strengths`:

- `capped` is the default: 20k nodes per group, and he plays one of the moves within 60 cp of the best, at random.
- `full` is his strength until now: 120k nodes per group, the best move.

To switch back, set `strength: "full"`. A mate in one is always played, on either preset. The bots' fallback and fair play stay at
`groupNodes`, unchanged.

Measured with `reports/recluse-strength.md`: two runs of 300 positions like his boards, native Stockfish 17.1 as on the engine server,
and his pick through the lobby's own code (`bosses/recluse-pick.ts`).

- `capped` measures about 2,650: 2,580 to 2,700 on the runs' rating lines, 2,670 to 2,735 on the app's curve. It makes a move losing
  over 10 points about as often as Stockfish's own UCI_Elo 2650 does (10.3% against 9.7%).
- `full` measured about 3,300.
- His search drops to a sixth of the nodes, about a quarter of the time (185 ms a move here, against 720 ms).

## Calls made

- **Fewer nodes, with a small window.** Fewer nodes is the knob that both weakens him and speeds him up, and it gives him an engine's
  natural mistakes rather than random ones. The window adds a little variety at little cost.
- **The window is in centipawns** (cpFromExpected), so in a won position a move that only still wins isn't counted as near one that
  wins more.
- **UCI_Elo on the engine server was not used.** The container can't set it today, and changing it would mean a new image, a new
  request and its own mate-in-one handling.
- **His strength is measured by loss per move**, the rating curve's own measure, against UCI_Elo levels on the same positions. It's
  not measured from games played against them, which would cost hours of container time. Each run's line is noisy, so the
  estimate is given as a range.
