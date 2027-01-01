# Hard finds on real games (anticheat surge, job J3)

Does a person's share of moves that few people find stay near their level's over many games, and how fast does somebody who takes an engine's move
20 or 25% of the time leave that range? Results: `notes/anticheat/hard-finds.md` on `claude/director-notes`.

Python 3 with `numpy pyarrow onnxruntime scikit-learn chess`. Run everything from one cache folder **outside the repository** (it holds players' names):

1. `scan.py <i> <of>`: September 2025 of Lichess's open database (CC0, its Hugging Face copy): the games with Lichess's own evaluations. Needs `raw/`.
   No player of an earlier run: names in anticheat-real's sampled eighth or the case-people sixteenth are never eligible.
2. `choose.py`: 45 players a rating band (20 past 2400) with 100 or more evaluated games at one speed, their first 100, and 2,000 single games of anybody.
3. `judge.py <slot> <slots>`: each position from move 11 on, not yet decided: Maia-3's chances at the player's rating, and a 20,000-node search's best six.
   A move is a find if it's within 1 point of the search's best (the live check's own measure).
4. `fit.py`: the chance that a person finds a good move, fitted on one half of the players and used on the other.
5. `person.py`: one person over 10, 25, 50 and 100 games, and engine users planted on the same people. `seq.py`: the same read after every game.

Also: `more.py` (fresh people: unmarked, and marked by Lichess since; the marks stay in the cache), `other.py` (another network's move in a sample of
positions: how often an engine user's move counts as a find), `relevel.py` (positions read at a higher level: a user whose rating has already risen).
Settings by environment: `TH`, `START`, `GAMES`, `TAU`, `ELOW`, `FRESH`, `UP`.
`good-moves.ts`: the reading as one pure function, tested against the Python to four decimals. Not live: see `docs/decisions/2027-01-01-good-moves-over-many-games.md`.
