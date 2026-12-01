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
same pass. Measured here: 7.6 s a search, about 3 minutes a side on one vCPU, $0.0034 a side, against about 1.1¢ a side on the engine
server, whose 250 searches a day would read about 10 sides. The queue at 500 daily players is in the report; the residents' host is the
cheaper one and keeps up with about one vCPU (the host needs `standard-3` by then: Eric's call when it comes, about the price of one more
vCPU). The engine server no longer checks 1 v 1. `deepFirst` asks for the newest game past the range only, at tier 1, once a watch. A
game the deep check read is read twice, the devices' numbers and its own, and the higher level stands (S4: the devices' read still
counts), within the range too.

**Unscored moves (Fable 7).** Measured on the bank: Maia's weight on sound moves the judge never scored is 18% on average in positions
whose top 8 are all sound (29% of counted positions), and 1.7% elsewhere. Leaving those plies out cost a third to a half of the first
game's catch at 1800 and above at the same honest rate; scoring them kept the catch (1800 26% after game 1 against 31%; 2100 16% against
18%) with held-out people at 8.0 per 1,000. So the program scores Maia's moves of 2% or more the judge didn't, in those plies only, with
the judge's own search, before pricing.

**Second choices and page switches (Fable 8).** Page switches are recorded per move in 1 v 1 (the mover's own count, sent with the
move; `ranked_1v1_games.away`), shown on the case page only, never scored; the privacy page names them. Mistakes against those a person
at their level makes are measured in the report ("Mistakes"): SEE_MISTAKES

**Bars (Fable 6; #1126 S1).** The `above` tables are a start and a step per game, read for every run length. The sim now plays honest
players at their label (its Stockfish players were capped at 2600, so its "2800" settled at 2696), a 2900 kind and a kind with
engine-checked preparation. Honest players' evidence a game past the range grows about 0.44 for each 100 rating points while engine
users' stays near 6.8, so each bar allows `drift.per100` a game for each 100 the top of their rating is past `drift.from`. Counting
from a later ply would remove preparation's extra evidence but also 43% of engine users'. SEE_BARS Every honest number in the report has
its 95% range beside it; no bar was moved by a point to fit a sample.
