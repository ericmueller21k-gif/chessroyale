# HunChess AntiCheat: start here

Everything we know, are building and still can't do, in one place, for any agent that lends a hand. Eric, Dec 31: "we definitely need all of this somewhere consolidated … where the agents can be collaboratively kind of seeing this."
**Treat the repo as private (Eric, Jan 1):** numbers, weak spots, designs and results all stand here. Only these stay out: which kinds of engine user the locked exam keeps back (the builders read this page, and the exam has to surprise them), and, as anywhere, keys, real people's names and player emails.

**The helpers' own messages, word for word:** `notes/messages/` (findings, numbers and handoffs by day, with a list).

Live system: `docs/areas/fairplay.md` (main), code `packages/anticheat`, `packages/server/src/fairplay*.ts`, the host's program `scripts/residents/`. Reports: `reports/fairplay*.md`, `reports/anticheat-pool.md`. Reviewer's API: `docs/fairplay-reviewer.md`.
**Each lane keeps its own page here: `notes/anticheat/<lane>.md`** (newest first: what was tried, on how many players, the result, dead or alive). Edit only your own; the director keeps this one.

## What Eric wants
- "The best anti-cheat chess system"; released only once it's robust. Honest players come first: no idea ships that flags more of them.
- Blatant engine users sure within 3 to 5 games. **Top priority among part-time users: spikes,** a run of moves far above their level, in game after game. Two or three spread-out engine moves a game: low priority.
- Flagged by mistake: watched until the number falls; out of the pool fast (he'd like 3 or 4 games). Someone who stops cheating and gets out is fine; who goes on is locked or comes back.
- A strong player playing stronger still (2500 like 2800) should stand out against how 2500s play.
- They aren't told. It runs by itself, start to finish; a person only when somebody writes in. No API bill: scheduled agents run on his plan. Small server costs are fine (he OK'd about 12 cents a day per 1,000 players); anything bigger is asked first.

## The stages
| Stage | How in | What it means | How out |
|---|---|---|---|
| Watch | a first sign | deeper checks; nothing changes for them | 30 quiet days |
| Review (gray area) | stronger evidence | off others' ladders; a person or later the rules decide | reads clean (being built: closes itself) |
| The silent pool | 1 v 1: review level; crowd: the pool's bar | they meet only pooled players and practice bots | 1 v 1 today: 10 solid clean games (median 30 games in the sim); crowd: one look after 20 matches |
| The lock (sure) | goes on in the pool | being built: no trading, gifts, parties or Weekly Cup, off everyone else's boards; they still earn as anyone; nothing to pay back if we were wrong | a person |
| Ban | a person only | can't sign in | an appeal by email |

True texts only: "Trading isn't available right now.", "You can't join a party right now.", "You can't join the Weekly Cup right now." Never a made-up error.

## How it reads a player today
- **1 v 1:** each move against what people of that level play (Maia-3, up to about 2400 here), over many games; the engine's 2nd and 3rd choices; a deep check with the full network. Moves are scored by both players' devices, checked by our host.
- **Crowd modes (50 v 50, Squads, raids):** each match's score from strength, hard finds against the room, timing, look-aways; a deep re-check; levels over matches.
- **The judges:** devices that score a round are audited by the engine server and struck when their numbers don't hold.

## Numbers so far (Dec 31; simulated unless it says real; small samples: directions, not promises)
| What | Today | Best tried |
|---|---|---|
| 1 v 1, engine every move | all found, median 1 to 4 games by level (trial) | |
| 1 v 1, engine on 40% / 30% / 20% of moves at 1500, reviewed by 30 games (trial, easier than real games) | 95% / 40% / 3% | |
| the same at 2100 | 75% / 5% / 0% | |
| 1 v 1, runs of 4 to 8 engine moves in a game, 90 games | 0 to 3% | the case reader's own pass mark |
| 1 v 1, only in hard moments, 30 games | 100% of 40 at 1500 and at 2100 (trial) | |
| 1 v 1, 2400 and up, engine on 40% of moves or less | 0% | |
| 1 v 1 honest, 30 games, REAL people (`reports/anticheat-real.md`) | 3 of 5,125 reviewed; improving players 6 of 1,100 | |
| 1 v 1, REAL accounts Lichess marked and that were gone, within 10 games (same report; marks aren't only for engines) | 7% reviewed; 16% of those whose results stood out | |
| Strong every-move users past Maia's range, 85 deep reads a day | 28% | 92% with their games read first; HELD: also flags prepared strong players |
| Crowd, engine every move: middle match pooled (first bank / held-out positions) | 3 / 6 | record alone 4 / 3; today's rule with the later moves OR the record: 4 / 3, and by match 5 77% / 98% (today 80% / 46%). 0 of 6,000 honest pooled. Simulated |
| Crowd, 30% / 20% of moves, pooled within 30 matches | 0 to 1% | 44 to 60% / 12 to 13% (10 real people in the room: 10% / 2%) |
| Crowd honest, sent to review within 30 matches | about 41 per 1,000 human-like (Maia at mixed strengths), nearly all strong; 0 pooled. A harsher mix with Stockfish-like and always-likeliest-move players gave 246: don't quote it as honest people | 1 of 173 real people watched by the record; 3.5% pooled on redrawn careers (`crowd.md`) |
| Way out, 1 v 1, honest | median about 30 games | not settled: the first figure (about 9 games) came from 9 players, don't use it |
| Way out, crowd, honest | middle stay 60 matches | 7 to 8 matches, two steps, then a person (not final) |

## Known weak spots (help wanted)
1. **Prepared players.** Honest people who play many memorized engine moves look like engine users to every check, today's 1 v 1 lock included (8 prepared moves a game: nearly all reviewed). **Nothing the lock takes away ships before the lock also asks for the later moves** (the first test's figures came from 9 players, don't quote them). One rule for all lanes: leave out what's prepared, or judge only later moves (the crowd's first test: also needing the picks from move 15 on leaves 5 of 780 pooled).
2. **Bursts** (spikes): barely seen today. In 50 v 50 the record puts runs of 4 on watch within 10 matches in 44% (first bank) to 83% (held-out), runs of 6 in 84 to 97%. In 1 v 1 a spike in the first 8 moves looks like preparation; telling them apart by a player's own earlier games failed (positions hardly ever repeat).
3. **Engine on under a third of moves,** worse the stronger the player; past Maia's range only the deep check sees anything.
4. Someone on the engine in some games only.
5. **Older or weaker engines** read much less like an engine than the modern one nearly every test plants, so catch rates measured with one modern engine are too good for them (first look, 8 people).
6. Somebody who stops in the pool gets out as fast as an honest player: accepted. In the 1 v 1 lane's first table a second free stay, stricter or not, is worse than sending a second pooling to a person, as today.
6. Squads has no data of its own; the crowd rests mostly on simulated people.
7. Two devices scoring a game could agree on a wrong number: our host will re-score a few random moves (planned).
8. Nobody has measured players back after a break, or one player at two speeds.
9. Things that aren't engines: win trading, second accounts, losing on purpose. A lane since tonight.

## Tried and dead (don't redo without a new reason)
- One threshold per match in the crowd, and a review by the best one or two matches: piles up honest strong players. Replaced by the average of the newest 10 (claude/fair-reviews).
- Think time as evidence by itself (the December run on real games): separates too poorly.
- Deep-checking only a side's heaviest moves: no better than the devices' numbers (48 games of one player each: 93% against 94%, the full check 94% too). A quarter of the nodes on every move looks as good at a quarter of the time: needs hundreds of honest sides.
- Counting clean moves alone to leave the pool (every 30%-user got out at 80 moves). It has to be evidence toward a person.
- First look only, the ideas lane's 600 players decide: a player's own earlier games as the baseline, easy moves as the baseline for hard ones, times that don't follow difficulty (details on its page).
- Simulated honest players to measure the honest rate: too odd. Honest rates come from real people's games (Lichess open database, names dropped).

## Lessons for every lane
- **Planted engine moves can give themselves away.** Leave out the planting engine's own top moves, put a planted move where an honest one would stand, and send honest and planted players through the same preparation (the exam lane found and closed two such leaks).
- Simulated catch rates look much better than real ones. Always say which kind a number is, on how many players, and against which honest people.
- What the exam can show: with both exams together and nobody flagged, at most 1.0 honest player per 1,000 over 30 games, 3.0 over 60, 6.0 over 90. A claim stands beside today's rules on the same people, never alone.
- D1 refuses a LIKE pattern over 50 bytes; the unit tests' database doesn't yet (a review on Dec 31 caught it).
- Compare every idea at an EQUAL HONEST RATE on people it never saw, never at today's bars: most first gains vanished that way.

## Who's on what
| Lane, page | Branch | Session |
|---|---|---|
| Case reader A: stories and odds, `case-reader-a.md` | claude/case-reader | session_01JuCWRtzK5BdM6e4Jjv9TRF |
| Case reader B: a model that learns, `case-reader-b.md` | claude/case-reader-b | session_01JuCWRrJ1rMx8Byd29d8Rfv |
| Real people's games, `people.md` | claude/case-people | session_01JuCWRshoMrTsGtJPryYBTB |
| Test players and the locked exam, `exam.md` | claude/case-exam | session_01JuCWRsb82UXtJx5iJxaQgE |
| 1 v 1 rules, `duel.md` | claude/anticheat-duel | session_01JuCWRroZbnvRLFgebHi6PR |
| Crowd rules (room record), `crowd.md` | claude/anticheat-crowd | session_01JuCWRsxLEWTcmfGWm5e5nJ |
| Ideas from public games, `ideas.md` | claude/anticheat-ideas | session_01JuCWRsQqeitAY9iJ8E9GAB |
| Cost, speed, the deep check's order, `speed.md` | claude/anticheat-speed (PR #1995) | session_01JuCWRuLityjszPahDDxDSW |
| The devices that score, `judges.md` | claude/anticheat-judges | session_01JuCWRtWVkafY8ikhuYHd1q |
| Fairer reviews and reports, `reviews.md` | claude/fair-reviews | session_01JuCWRvsuuFqCZXYjFaLYq8 |
| What the lock does, `lock.md` | claude/after-caught | session_01JuCWRs95cnjMGpLHsu9cwE |
| Running by itself, support mail, `by-itself.md` | claude/fairplay-runs-itself | session_01JuCWRsY8TEHRznCmRthSDn |
| Not engines: win trading and second accounts, `not-engines.md` | claude/anticheat-not-engines | session_01JuCWRs42FjvAVhBM1dZM31 |
| The whole thing at once, a season with cheaters in it, `season.md` | claude/anticheat-season | session_01JuCWRsFwNFMciyJD3tqYvu |
| The modes without a check of their own, `modes.md` | claude/anticheat-modes | session_01JuCWRvVwKi8PHCK3Q5ZajN |
| A careful cheater acting like a strong person, `actor.md` | claude/anticheat-actor | session_01JuCWRtvUtPAo7R7XRwxhrQ |
| The opening check (Eric, Jan 1): openings known by heart, `opening-check.md` (honest players) and `opening-check-weaker.md` (weaker ones); brief `../briefs/opening-check.md` | claude/opening-check-honest, -cheater, -play | O1, O2, O3: see STATUS |
| What moves can't tell: the examiner bot, other speeds, a look at the top, `beyond-moves.md` | claude/anticheat-beyond-moves | session_01JuCWRskuu3ciAzxikPrFUv |
| How fast people take back a piece (from real games), `decoy.md` | claude/anticheat-decoy | session_01JuCWRrwwPNnJ21BazENsFt |
| A 1 v 1 with extra checks by choice: playback and fast moves, `opt-in.md` | claude/opt-in-checks | session_01JuCWRsiHdbev4QCanXKR6n |
| **The surge's eight lanes (Jan 1)**: full file, adding up, hard finds, honest edge, many engines, bench, Squads, checker | pages `full-file.md`, `sum.md`, `hard-finds.md`, `honest-edge.md`, `many-engines.md`, `bench.md`, `squads.md`, `checked.md`; brief `../briefs/anticheat-surge.md` | J1 session_01JuCWRs3axvKCT5PbJUkcMH, J2 session_01JuCWRsfGp4bcEAHKCLCw5s, J3 session_01JuCWRtJyDEdDYKvyKjH71c, J4 session_01JuCWRv5wgirpdAav8PKbJo, J5 session_01JuCWRtrSYhBVZgYpChUd9Z, J6 session_01JuCWRrKe63kQKLC1KL7T1G, J7 session_01JuCWRvtTuRd7fBUxBhuFAt, J8 session_01JuCWRrKSvs6jwVUJQZR6SA |

The two case-reader builders don't read each other's page until both have had one run of the exam.

## How a change gets in
Beats what's live at the same or a lower honest rate, on people it never saw → its own PR, full lane, an independent reviewer → merged by the director. Anything new that judges people runs logged only first. GitHub's machines: 8 at a time for the whole group, more overnight when the director says so.
The numbers are public, settings included (Eric, Jan 1: "We can put it anywhere"). Kept in `data/`: the fitted numbers, the 50 v 50 check's frozen test, and the ranges we may move the limits in on opening day (`data/opening-day-limits.md`).
