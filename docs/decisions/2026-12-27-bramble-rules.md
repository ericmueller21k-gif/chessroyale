# Bramble's rules (Dec 27, 2026)

Eric's honey bear, rules only (`kit: null`: nobody meets him yet). `bosses/bramble.ts` has every rule and odd move.

- **Bubbles and honeycomb ask the host the way Babur's balloons and hoops do.** From an old tab no comb comes.
- **His move is picked before the comb and shown after it**, so the engine checks the exact position you'll face. He lays it where your best move off it costs at most 1 pawn.
- **It dries up early** when that cost passes 3 pawns after a later move of his, and always when you have no move off it.
- **The judge** scores a caught piece as gone. A fair trade isn't counted twice.
- **A sealed piece** he can't eat is safe from his own moves (the held pieces' rule) and is let go after 2 of your turns.
- **The Last Stand** sits out while a comb is down, a piece is sealed or a bubble has just landed.
- **`landPct` is 20, up from 12.5:** a quarter of his bubbles find no room. A battle's are worth 1.56 pawns worked out, and 1.19 to 1.31 counted in the sims' landings.
- **Sim** (`{"stockfish": true}`, 96 battles, before the early drying and the letting go): crowd score 0.04 (± 0.01), 0.06 in the run at these settings, 41 moves, 1.6 combs. Without his powers, 0.14 (± 0.05). **It misses the 0.08 to 0.55 asked for**; the director accepted it, and Eric's playtest decides.
- **Sims since Dec 23** without that switch play the easy stand-in, which the bots nearly always beat.
