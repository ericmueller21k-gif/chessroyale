# 1 v 1 detection: opening theory is never evidence (Dec 1, 2026)

#1127's sim found honest players with engine-checked opening preparation reviewed 753 per 1,000 at 2100 and 107 at 2600: a strong player's
prepared lines are engine moves. Eric, Dec 1: "a big database? for opening moves? how is it big lol, they are all known openings, lets
get that built asap". Brief: `notes/briefs/duel-detection-theory.md` on the director's notes. Numbers: `reports/fairplay-duel.md`,
"Opening theory".

**What counts as theory.** A move counts as theory when it's played into a well-known position and every move before it was too. The
move that leaves the set counts, and so does everything after it, even a move that goes back into a known position. The call: the brief
says "the position it's played in"; we take "the position it leads to", so a rare move or a novelty in a known position counts (it's
exactly where prepared engine moves start), and an engine user never gets their first move out of theory for free. The 8 plies of the
book still never count, theory or not.

**The set** (`packages/chess/src/theory-data.ts`, `chess/src/theory.ts`, built by `chess/scripts/build-theory.ts`): every position of the
Lichess masters database (about 3 million over-the-board games of players rated 2200 and up) reached from the start by moves played in
BAR or more of its games, and every position along our named openings' lines (lichess-org/chess-openings, CC0: the same TSVs as
`openings.json`), SIZE positions in all, stored as sorted 32-bit hashes of the position (the FEN's first four fields) in base 36: KB KB.
The crawl asked the explorer one position at a time, best-first, with a pause between, and caches every answer
(`data/theory-cache/`, not committed), so extending it later asks only for what it hasn't seen. It ships in the chess package, so the
server, our residents' program and the sim read the same set; it's never fetched at game time, and the app's bundle leaves it out (only
the server names the plies).

**The bar, by data.** On 337,000 real rated blitz and rapid games from Lichess's open database (CC0; Jan 1, 2024), the share of games
still in theory after the book barely moves with the bar: at 2100, 23% at a bar of 3,000 games, 29% at 600, RESULT at BAR. Real online
games leave known positions early (half of 2100 games by ply 6), so a lower bar mostly adds deep main lines that strong players reach.
BAR is where the crawl stood when the gain had flattened; the cache makes a lower bar a later run.

**Positions real rated players reach often.** The explorer's database of Lichess's own rated games needs a token (401), so we measured
from the open database instead: positions reached in 30 or more of 200,000 games (3,400 of them beyond the set) took held-out 2100 games
0.2 plies further on average. Not worth shipping: masters' positions and the named lines are the set.

**Where it's used.** `duelJudgePlies` starts at `duelCountFrom` (the book or the end of theory, whichever is later), so devices and our
residents' program are never asked to score a theory ply, and the deep check's plies follow. A side stored before this change is read
without its theory plies (`unpackAll`). Nothing else changed: the bars, the evidence and the levels are as they were.

**Repeats aren't built.** The brief asked for "a player repeating the same position-and-move across their own games" if the sim shows it
helps beyond the set. Measured on the same real players (their earlier games in the sample): a game's path past public theory repeats
one of their earlier games' for 0.05 to 0.3 of their own plies a game, and in the 8 moves after the book only 0.3% to 2.3% of their
moves were played in a position they'd had before with the same move (4.6% at 2400 with 10+ earlier games). REPEAT_SIM. Opponents vary
too much for a repertoire past theory to repeat.

**The sim.** Each game's first counting ply is drawn from the real games near the player's rating (`packages/sim/data/theory-real.json`,
`theory-real.ts`). The prep kind plays masters' lines (each move as often as masters play it, while the set goes on) against a real
opponent at their rating (Lichess's moves, or masters' where fewer than 20 were seen), then the strong engine's moves for the rest of its
first 8 moves after the book; 1500 is added. RESULT_PREP.
