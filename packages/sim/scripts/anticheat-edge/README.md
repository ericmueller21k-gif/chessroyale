# The honest edge: who counts as what

Written before any reading was run on these people. Lichess's open database, September 2025 (CC0; its copy on Hugging Face). An eighth of the month's players by a hash, less the eighth earlier runs
drew from, the sixteenth the case reader's exams draw from, and the half of names `refit+move` was fitted on. Rated games in HunChess's kinds of clock (1+1, 2+1 and up, short of classical), 24 plies or more.
25 to 30 games a person, the first ones in the month unless it says otherwise. Marked, closed and missing accounts are left out.
"Top 1%" is among people of the same main speed (25 or more of the games read in it), in a pool drawn at random.

| Kind | Rule |
|---|---|
| control | drawn at random from the pool, in no other kind |
| improver | up more than 150 within 50 games of one speed; read from there on |
| back | no rated game in any speed for 365 days or more before their first game of the month, and games before that; read as our 1 v 1 does after a break (an unsure rating, read generously), and again as if never away |
| new and strong | account made in the month or the 30 days before, first game at 1500, reached 1950; read from game 1 |
| theory | top 1% by how many plies their games stay in our theory set |
| one opening | top 1% by the share of games that start with the same four moves of their own, each color apart (changed before any reading: hardly anybody repeats 16 plies) |
| tactics | puzzle rating furthest above their game rating: top 3% of those with 300 puzzles or more (2% at first; changed before any reading, for want of people) |
| very slow | top 1% by least clock left at move 20 |
| very fast | top 1% by the shortest middle think time for the clock |
| mouse-slow | top 1% by the middle time a plain recapture takes them (15 or more of them) |
| premove | top 1% by the share of moves that take 0 s |
| one speed | 400 or more better in one speed than in another (8 or more games there); read in the better one, at their own rating and again as if rated by the weaker one |

A person who fits two kinds goes to the first they fit in this order: new and strong, back, improver, one speed, tactics, theory, one opening, premove, mouse-slow, very slow, very fast.

Readings: today's `duelLevel` with its reason; the guard at 4; `refit+move late` and `refit+move after`, frozen on other people; the seconds of plain recaptures. Each is read after every game up to 30 at
the bars it came with. A kind stands out when more of it is flagged than of the control group. With about 20 people a kind, 0 flagged still allows up to 1 in 7, so the average evidence is compared too.

## What's saved, and what isn't
| On the branch | What it is |
|---|---|
| `frozen.json` | the ideas lane's fit (numbers only) |
| `people.json` | each chosen person's random number, kind, weaker speed's rating, days away |
| `../../data/anticheat-real-batch/edge-a`, `-b`, `-c.json.gz` | every chosen person's games (moves, clocks, random numbers) |
| `../../data/anticheat-real-batch/won-even`, `-odd.json.gz` | the same games with the moves `score-won.ts` reads again: everybody's own moves after the book that had no Maia prices: won positions, only moves and recaptures, and lost ones, which it skips (even random numbers: for setting a bar; odd: unseen until the 1 v 1 lane's final test) |
| `../../data/anticheat-edge/*.sealed` | the judged sides of all 292 people (the two batch runs, `edge-a-*` and `edge-b-*`; plan c; and the early runs of 63 people), sealed: they need the run's key |
| `../../data/anticheat-edge/won-even-*.sealed` | `score-won.ts` on the even half (run 53093479826): 4,301 games, 55,242 moves, sealed to the run's key |
| `../../data/anticheat-edge/won-odd-*.sealed` | the same on the odd half (run 53098601130): 4,303 games, 55,163 moves. Used once, on Jan 1, for the two-game rule's final test: a changed rule needs new people |
| `../../data/anticheat-edge/for-squads.sealed` | all 292 people's judged sides again, one line a person, sealed to the Squads lane's key (`reseal.ts`) |
| `../../data/anticheat-edge/for-duel-even-*.sealed` | the even half only, sealed to the 1 v 1 lane's key: the older judged sides (`older`) and the moves read again (`won`) |
| `../../data/anticheat-edge/for-engines-even-*.sealed` | the even half's theory and control people only, the same two files, sealed to the many-engines lane's key |
| `../../data/anticheat-edge/clocks.jsonl.gz` | 480 people's games with clocks in hundredths, for `plain-edge.ts`; dates made relative |
| `results/` | the printed totals behind the page |
| `steps/` | the scripts before `features.ts`, in order: `one.sh`, `p1.py`, `p2.py`, then `features.ts`, `choose.ts rank`, `labels.py`, `choose.ts plan`, `clocks.py` |

Checked on Jan 1: `people.json`, the plans, the sealed files and the key give back the page's readings. The timing score moves a little, since the plans round their times.

Not on a branch, on purpose:
- **The run's private key.** One copy is on the session's machine, one sealed with the director. If both are lost, the sealed files can't be opened: make a new key (`makeKeys` in `../anticheat-real/seal.ts`) and judge the three plans again, about 23 hours of one core (8 runners: under an hour).
- **Files with real usernames:** `cand.json`, `labels.json` (marked or closed), `history.json`, `top.json`, `rows.json`, `chosen.json` and the games they came from. To rebuild: `export EDGE_DIR=<work folder>`, go there, put `steps/files.json` in it, make `hf/` and `games/`, and a Python venv `v/` with duckdb. Then `steps/one.sh 0` to `61` (6 GB, about 10 minutes), `p1.py` (writes `cand.json`), `p2.py` (the games), `features.ts` for its 4 shards, `choose.ts rank` (`top.json`, `rows.json`), and `labels.py` (Lichess's site, one request at a time). Marks will have changed since, and `choose.ts plan` draws new random numbers, so a new bank is a little different. `recaptures.ts` needs these files: it's the one table on the page that can't be made again from the branch alone.
