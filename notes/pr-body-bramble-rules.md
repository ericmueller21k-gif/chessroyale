# Bramble's rules, server, sim and tests (not playable yet)

Eric's honey bear. `kit: null`, so no player meets him until his art (`claude/bear-boss`) is wired. Nothing changes for players in this PR.

**Honey bubbles.** One a minute of battle time. At the end of his next turn it pops or lands as his piece. 20% land, at most 3 a battle: a pawn until one has landed, then 80 / 7.5 / 7.5 / 5 pawn, knight, bishop, rook. Babur's landing guards apply, and no message tells a player or the host what a bubble will do.

**The Honeycomb.** From the rage meter, warned a turn ahead. He lays it over 18 squares of b2 to g7, then his move shows. The first of your pieces to move onto it is sealed and eaten before his move. If he can't eat it yet, it stays sealed, safe from his own moves, and he lets it go after 2 of your turns. Your king wipes the cell he steps on. With nothing caught it dries up after 4 of your turns.

**A move off the comb.** He lays it only where your best move off it costs you at most 1 pawn. After each later move of his the engine looks again, and over 3 pawns the comb dries up. It always dries up before a turn that would leave you no move off it.

**The judge.** Scores, bots, hints and the God King's move count a caught piece as gone. The God King never plays onto the comb.

**Protocol.** Score jobs and prefetch plans get an optional `comb`, the `hoops` ask an optional `comb` and `cells`, and the boss view an optional `bramble`. An older app ignores them.

**The sim misses the brief's range.** Crowd score 0.06 in 41 moves (asked: 0.08 to 0.55, 33 to 57 moves). Three runs together, 96 battles: 0.04 (± 0.01). Without his powers: 0.14 (± 0.05). Birdie and Chandy shipped at 0.02. The sims ran before the two softer rules (drying early, letting go). Bubbles are worth 1.56 pawns a battle worked out, and 1.19 to 1.31 counted in the sims' landings. Details: `docs/decisions/2026-12-27-bramble-rules.md`.

**Sim tool.** `{"stockfish": true}` in `boss-sim.ts` plays the boss as Stockfish at his rating. Since Dec 23 a sim without it plays the easy stand-in, so its scores can't be compared with older runs.

## Checks changed (old → new)
- `several-bosses.test.ts`: `addsPieces` list of five → six, with `bramble`, and a reading for him.
- `several-bosses.test.ts`, floors of three: battles of 30 moves → 40. Bramble took the spare slot Ginger had on a second floor, and on her own floor her ultimate comes after move 30.
- `boss-kit.test.ts`: the hand-written sum of his turn's hold gains `brambleTurnMs`.
- `king-save-altered.test.ts`: every boss with powers audited → Bramble too. The save sits out over a comb, a sealed piece and a bubble just landed, and six battles play it through. Its `play` helper can now play a sound move. No fix was needed.
- `boss-kit-lib.ts`, held pieces safe from his move: the pieces held on your last turn → also one the comb caught this turn that he couldn't eat.
- `boss-kit-parity-lib.ts`: a comment only. No check removed.

## Tests
New: `bramble.test.ts` (25), `bramble-lobby.test.ts` (2). Green here: typecheck, and all of `packages/chess`, `packages/server`, `packages/app` and `packages/core`. Not run: e2e.

**Lane:** boss. The impact map suggests full, because `protocol.ts` changed (optional fields only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvqMd3Gw5ZKW4dRswL
