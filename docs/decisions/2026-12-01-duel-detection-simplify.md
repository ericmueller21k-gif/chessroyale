# Ranked 1 v 1 detection, simplified (Dec 1, 2026)

Eric (Dec 1) asked for a fresh look at 1 v 1 detection ("maybe your eyes are getting tired"); Fable's review and the #1126 review fed
this job (`notes/briefs/duel-detection-simplify.md` on the director's notes). Numbers: `reports/fairplay-duel.md`; how it works now:
[fairplay.md](../areas/fairplay.md), "1 v 1".

**No side left alone (Fable 1, 9).** Our residents' program scores every ply two people's devices didn't agree on: a device that never
posted, a difference, two builds, or two accounts on one device. It runs the same WebAssembly build as the app, so its number stands, and a
device whose number differs from ours on the same build lied; that's charged to its owner only. The program is asked `settleMinutes`
after the game; a game it hasn't scored in `programWaitHours` settles with those plies left out. Retired with it: one device's moves
counting toward a watch (`aloneCap`), the engine server's dispute vote (`disputeTie`) and charging both players meanwhile, the verdict's
games sent to the server first (`serverFirst`), and projecting missing plies' evidence. **The build** a device posts is the judge's
(`duelJudgeVersion`: the engine file and its version, its node budget, the judge's revision), and the app's version is kept beside it for
a person. The call: comparing the app's commit would make every deploy a mismatch for players on a cached page, while the numbers only
depend on the engine and the judge's job; `DUEL_JUDGE_REV` is bumped when a change alters a device's numbers, and a test checks the
engine's version against the installed package. A mismatch is a missing check, never a dispute.

**What changed nothing is gone (Fable 2, 3; #1126 S3).** The evidence alone decides: one watch bar (12) and one review bar (20). The
accuracy, results and climb points (the evidence test alone decided before, as Fable read), the look-back with its second pricing
pipeline (it could only keep a watch, and honest improvers crossed it more often than climbers), and `cheatServer` (no measured catch,
and it read a strong person's surplus higher) are removed. Strength against rating, results, the climb, mistakes and page switches show
on the case page as facts. Shown in a paired run (the deep check and the unscored-move fix off, the same draws as `main`): held-out steady
9.0 per 1,000 (worst 15.0, watch 133.0), and every engine user's row the same as `main`, to the person.

**The deep check moves to the residents' host (Fable 4; #1126 S4, S5).** One search a position over a group of 8 (the move played, the
judge's best, Maia's moves with 5% or more at the level, then her next likeliest), the full network at 2M nodes, priced by Maia in the
same pass. Measured here: 7.6 s a search, about 2.5 minutes a side on one vCPU (about 20 positions), $0.003 a side, against about 0.9¢
a side on the engine server, whose 250 searches a day would read about 13 sides. The queue at 500 daily players is in the report; the residents' host is the
cheaper one and keeps up with about one vCPU (the host needs `standard-3` by then: Eric's call when it comes, about the price of one more
vCPU). The engine server no longer checks 1 v 1. `deepFirst` asks for the newest game past the range only, at tier 1, once a watch. A
game the deep check read is read twice, the devices' numbers and its own, and the higher level stands (S4: the devices' read still
counts), within the range too.

**Unscored moves (Fable 7).** Measured on the bank: Maia's weight on sound moves the judge never scored is 13% on average in positions
whose top 8 are all sound (19% of counted positions; above 20% in a quarter of them), and 4.6% elsewhere. Leaving those plies out cost a third to a half of the first
game's catch at 1800 and above at the same honest rate; scoring them kept the catch (1800 26% after game 1 against 31%; 2100 16% against
18%) with held-out people at 8.0 per 1,000. So the program scores Maia's moves of 2% or more the judge didn't, in those plies only, with
the judge's own search, before pricing.

**Second choices and page switches (Fable 8).** Page switches are recorded per move in 1 v 1 (the mover's own count, sent with the
move; `ranked_1v1_games.away`), shown on the case page only, never scored; the privacy page names them. Mistakes against those a person
at their level makes are measured in the report ("Mistakes"): they don't separate here, so they're a fact on the case page and never
scored. Over the first 10 games, a player on the engine's second or third choice falls below the held-out people's 1st percentile 8% of
the time (a 30% part-timer 15%), because the held-out people themselves make far fewer mistakes than Maia's people do (their 1st
percentile is a z of −4.4). Real games, the next job, will say how real people's mistakes compare with Maia's.

**Bars (Fable 6; #1126 S1).** The `above` tables are a start and a step per game, read for every run length. The sim now plays honest
players at their label (its Stockfish players were capped at 2600, so its "2800" settled at 2696), a 2900 kind and a kind with
engine-checked preparation. Honest players' evidence a game past the range grows about 0.44 for each 100 rating points while engine
users' stays near 6.8, so each bar allows `drift.per100` a game for each 100 the top of their rating is past `drift.from`. Counting
from a later ply would remove preparation's extra evidence but also 43% of engine users'. A coarse grid (0.4, 0.5 and 0.7 a game, and
steeper steps) chose 0.7 from 2600: the lowest that keeps every honest kind past the range near the steady rate. The final run, per
1,000 within 30 games: 2400 1.7, 2500 3.3, 2600 0, 2700 6.7, 2800 0, 2900 6.7 (each with its range in the report). Engine users on every
move are reviewed within 5 games 90%, 75%, 62% and 44% at 2400 to 2700, and 99%, 100%, 99% and 86% within 10; on the devices' numbers
alone (a cheater faster than the deep check) 80%, 67%, 53% and 35% within 5. #1126's 70 to 77% within 5 was measured against honest
players capped at 2600. Every honest number in the report has its 95% range beside it; the in-range bars are unchanged (held-out steady
6.7 per 1,000, 4.3 to 10.3).

**Open: memorized preparation.** The new kind plays the strong engine's move for its first 8 moves after the book, every game, and the
rest as Stockfish's limited strength. It's reviewed 753 per 1,000 at 2100 and 107 past the range at 2600, because those 8 moves read
exactly as an engine user's would; this was true before this change too. The sim's version is harsh (engine moves in the bank's
middlegame positions, where Maia rarely expects them; real theory is mostly moves Maia knows), but only real games can say how harsh.
What tells real preparation apart is that it repeats: the same position and move in game after game. A filter on that needs openings
that repeat, which the bank's 30 games can't model fairly, so it belongs to the real-games job (Fable 10), with this kind as its test.
The reviewer's brief says where a prepared player's evidence sits.
