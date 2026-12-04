# 1 v 1 detection: opening theory is never evidence (Dec 1, 2026)

#1127's sim found honest players with engine-checked opening preparation reviewed 753 per 1,000 at 2100 and 107 at 2600, because a strong
player's prepared lines are engine moves. Eric, Dec 1: "a big database? for opening moves? how is it big lol, they are all known
openings, lets get that built asap". Brief: `notes/briefs/duel-detection-theory.md` on the director's notes. Numbers:
`reports/fairplay-duel.md`, "Opening theory".

**What counts as theory.** A move is theory when it's played into a well-known position and every move before it was too. The move that
leaves the set counts, and so does everything after it, even a move back into a known position. The call: the brief says "the position
it's played in"; we take the position it leads to, so a rare move or a novelty in a known position counts (that's exactly where prepared
engine moves start), and an engine user never gets their first move out of theory for free. The book's 8 plies still never count.

**The set** (`packages/chess/src/theory-data.ts`, read by `theory.ts`, built by `packages/chess/scripts/build-theory.ts`): every
position of the Lichess masters database (about 3 million over-the-board games of players rated 2200 and up) reached from the start by
moves played in 500 or more of its games (10,187), and every position along our named openings' lines (lichess-org/chess-openings, CC0,
the same TSVs as `openings.json`: 7,863), 14,887 in all. They're stored as sorted 32-bit hashes of the position (the FEN's first four
fields), 72 KB. The crawl asked the explorer one position at a time, most-played first, with a pause between (about 2 a second, 10,400
positions); its answers are cached in `data/theory-cache/` (not committed: a lower bar later is a fresh crawl of about an hour and a half).
The set is a generated module rather than JSON because Playwright's loader can't import JSON without an import attribute. The server
(3.08 MB bundle with it) and our residents' program read it; the app's bundle leaves it out, since only the server names the plies.

**The bar, by data.** On 337,000 real rated blitz and rapid games from Lichess's open database (CC0; Jan 1, 2024; `theory-real.ts`), the
share of 2100 games still in theory through the book rises only from 23% at a bar of 3,000 games to 29% at 600, and at 12 plies from 5%
to 7% (8% at 500). Real online games leave known positions early: half of 2100 games are out by ply 6. A lower bar mostly adds deep main
lines that strong players reach, so 500 is where we stopped; the gain was flat.

**Positions real rated players reach often.** The explorer's database of Lichess's own rated games needs a token (401), so we measured
from the open database instead: positions reached in 30 or more of 200,000 games (3,400 beyond the set) took held-out 2100 games 0.2
plies further on average. That isn't worth shipping, so the set is masters' positions and the named lines.

**Where it's used.** `duelJudgePlies` starts at `duelCountFrom` (the later of the book and the end of theory), so no device and not our
residents' program is asked to score a theory ply, and the deep check's plies follow. A side stored before this change is read without
its theory plies (`unpackAll`, and the oldest rows' `moves`). The bars, the evidence and the levels are unchanged.

**Repeats aren't built.** The brief asked for "a player repeating the same position-and-move across their own games" if the sim shows it
helps beyond the set. On the same real players (their earlier games in the sample), a game's path past theory repeats one of their own
for 0.01 to 0.21 of their moves a game, and of their 8 moves after the book only 0.1% to 3.8% were played in a position they'd had
before, with the same move, path or not (the most at 2600 with 10 or more earlier games). Opponents vary too much for a repertoire past theory to
come up again. In the sim (pooled, paired), carrying each game past theory by its path's repeats moved the prep kind from 756 to 748 per
1,000 at 1500, 445 to 423 at 2100 and 39 to 35 at 2600, each inside its range.

**The sim** (`fairplay-duel-sim.ts`). Each game's first counting ply is drawn from the real games near the player's rating
(`packages/sim/data/theory-real.json`). The prep kind plays masters' lines (each move as often as masters play it, while the set goes on)
against a real opponent at its rating (Lichess's moves there, or masters' where fewer than 20 were seen), then the strong engine's moves
for the rest of its first 8 moves after the book; a 1500 prep kind is added. Every career draws from its own stream and every ply's picks
are drawn whether it's scored or not, so a run with `DUEL_NOTHEORY=1` plays the same moves and the two pair exactly. Both runs pool two
draws (#1127's S3) and ran on GitHub's runners (Eric, Dec 2), sharded by career and merged into the same report one box writes.

**What it does** (per 1,000 reviewed within 30 games, on #1127's fixes, paired against counting from the book). The prep kind: 1500
756 (870 without), 2100 445 (697), 2600 39 (113). Held-out steady players 5.5 (4.8), and every other honest kind within its range of the
paired run. Engine users in Maia's range are unchanged (after game 1 within a point; within 5, 98 to 100%). Past the range, within 5
games: 2400 76% (79%), 2500 72% (76%), 2600 58% (65%), 2700 43% (49%); within 10: 99%, 98%, 95%, 88% (100%, 99%, 97%, 91%). That loss is
the sim's theory plies being the bank's own positions, which carry evidence a real theory move wouldn't, so it's likely smaller in real
games; the bars stay as they are.

**What stays open.** The prep kind is still reviewed 445 times per 1,000 at 2100: it plays 8 engine-perfect moves after the book in every
game, and real games leave theory about 1.4 of its moves in, so most of its prepared moves come in positions few people have reached. On
the move level that's an engine's play, and no opening set can tell the two apart. The real data also suggests the prep kind overstates
real preparation: players almost never meet the same position past theory twice (above), so memorized engine lines can't cover many of
a real player's moves. The reviewer's brief tells a person to look at where in the game the best moves come.
