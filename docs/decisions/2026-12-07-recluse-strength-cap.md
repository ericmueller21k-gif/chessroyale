# The Hidden Boss's strength in phase 2 online, capped (Dec 7, 2026)

Eric, Dec 6: "I don't think it should play over like 3,000 no matter what... I'd almost say around 2,500 to 2,750 strength should be his
average in these matches... But keep his current strength in the code as an option."

**What changed:** `RECLUSE_ONLINE.strength` picks a preset. `capped` (the default) searches 20k nodes a group and plays one of the moves
within 60 cp of the best. `full` is the old 120k nodes and the best move; set `strength: "full"` to switch back. A mate in one is always
played. The bots' fallback and fair play are unchanged.

**Measured** (`reports/recluse-strength.md`, native Stockfish 17.1, 600 positions): `capped` is about 2,650 (range 2,580 to 2,735),
`full` about 3,300. His search time falls from about 720 ms to 185 ms a move.

**Calls made:**
- Fewer nodes is the knob that both weakens and speeds him, with an engine's natural mistakes. The window adds a little variety.
- The window is in centipawns, so a move that only still wins isn't near one that wins more. In a decided position (the best
  at `cpFromExpected`'s bounds) the curve is flat, so he plays the best alone there (the review of #1322, M1).
- UCI_Elo on the engine server wasn't used: the container can't set it today.
- Strength is measured by loss per move against UCI_Elo levels, not by played games, which would cost hours of container time.
