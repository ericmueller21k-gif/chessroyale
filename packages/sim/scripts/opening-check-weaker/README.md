# The opening check: weaker players, and how much proof a check gives

Run from a folder that has `src/` (these scripts), `data/` and the built tools. The games, the salt and every extract stay out of the repo; names become salted hashes as they are read.

1. Tools: `g++ -O2 -o src/ext ext.cpp`; `cargo build --release` (the `walk` tool); `pip install chess zstandard numpy`; Stockfish for `eng.py`.
2. Games: `head -c 8 /dev/urandom > data/salt; SALTFILE=data/salt src/many.sh 2026-11 data/nov 5 <start in MB>...` reads 50 MB parts of the open database. Used: November, parts 0 to 1450, 10000 to 10450, 20000 to 20450 and 29000 to 29450; August, parts 0 to 2150 (only for step 5's table).
3. The shared set: `conv.py <O1's positions.json> data/set.json`, then `walk visits data/set.json data/nov/p*.tsv > data/v.tsv`.
4. Popular openings: `count.py data/v.tsv data/set.json`, `rare.py` (needs `data/ngames.tsv`: games per person and color, 30 or more), `fit.py`, then `llr.py 2|3|4|"3 rare"|studied|real`.
5. A player's own openings: `walk tree 2200 19 50 data/aug/*.tsv > data/tree50.tsv`, `known.py`, `walk own data/known.tsv <November files in order of time> > data/own.tsv`, `own.py data/own.tsv`.
6. `time_taken.py` (seconds on known moves), `eng.py` (is an engine's first choice a known move?).
