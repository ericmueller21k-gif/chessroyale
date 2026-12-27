# Bramble's rules (Dec 27, 2026)

Eric's honey bear, rules only (`kit: null`: nobody meets him yet). `bosses/bramble.ts` has every rule and odd move.

- **Bubbles and honeycomb ask the host the way Babur's balloons and hoops do.** From an old tab no comb comes; he asks again next turn.
- **His move is picked before the comb and shown after it**: the engine checks the exact position you'll face. Your best move off the comb costs you at most 1 pawn.
- **The judge** scores a caught piece as gone, never better than your best move off the comb. A fair trade isn't counted twice.
- **A sealed piece** he can't eat yet is safe from his moves from your next turn on (the held pieces' rule).
- **The Last Stand** sits out while a comb is down, a piece is sealed or a bubble has just landed.
- **`landPct` is 20, up from 12.5:** a quarter of his bubbles find no room. A battle's are worth 1.56 pawns.
- **Sim** (`{"stockfish": true}`, 32 battles a run): crowd score 0.06 in 41 moves, 1.6 combs a battle. **This misses the 0.08 to 0.55 asked for**; the director accepted it, and Eric's playtest decides. Three runs together: 0.04 (± 0.01); without his powers 0.14 (± 0.05). Birdie and Chandy shipped at 0.02. The offset can't help: the engine's floor is about 1320.
- **Sims since Dec 23** without that switch play the easy stand-in, which the bots nearly always beat.
