# The opening check: the shared positions and the tool behind them

`packages/sim/data/opening-check/positions.json`: 40 openings. Each has `name`, `line` (moves from the start), `epd` (the position asked from) and
`nodes`, a table by EPD (board, turn, castling, en passant) for the next 6 half-moves:
- `known`: the moves at least 10% of 2200+ players chose there, the most played first (the first is the one to play for somebody who misses).
- `games`: how many 2200+ players' moves that rests on. A position that isn't in the table had under 50: nothing to judge, so stop there.
- `plain`: not empty when the move tests nothing (`check`, `recapture`, or `one move` played by 90% or more). Don't count those.
The moves come from October 2026 (rated blitz and rapid, Lichess open database); every test uses November 2026.

`extract` reads a piece of the open database (any byte range: it finds the next frame) and keeps the first 32 half-moves and clocks of games with a
side in a rating range. Names become salted hashes in memory. The salt and the extracts stay out of the repo.
`cargo run --release --bin extract -- <piece.zst> <out.bin> <saltfile> <minElo> <maxElo> <keep 1 game in N>`
`cargo run --release --bin posset -- lines.txt <folder of .bin> positions.json 99`
`cargo run --release --bin own -- <October folder> <November folder>`: a player's own openings, seen again. Prints counts only.
`cargo run --release --bin pop -- <October folder> <November folder> lines.txt`: the 40 popular positions. Prints counts only.
`cargo run --release --bin sides -- <October folder> <November folder> sides.tsv`, then `python3 sides.py`, `weigh.py` and `weigh-cold.py` beside that file
(numpy): the other side's moves, the spread between people, and both sides weighed together. `sides.tsv` has made-up person numbers; keep it out of the repo.
The results: `reports/opening-check-honest.md`.
