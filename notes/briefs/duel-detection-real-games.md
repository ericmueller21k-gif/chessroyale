# 1 v 1 detection: calibrate on real games

**Theory status (Dec 1, #1127+theory branch):** a 72 KB masters/named-openings theory set landed on claude/duel-detection-theory; the sim's prep stress kind (8 engine moves past the book every game) still reads 580 per 1,000 at 2100, but real Lichess games leave theory early (22% still in theory past the book at 2100), so the stress kind likely overstates real prep. On real data: measure how often real strong honest players (incl. titled accounts) are reviewed; that settles it.

**Originally: FIRST, before anything else (found by #1127's sim): honest players who play engine-checked opening preparation are reviewed 753 per
1,000 at 2100 and 107 at 2600 (true on main too).** Fix it with real openings: e.g. a wide book from the Lichess opening explorer or the
masters database (positions played often by many rated players aren't counted), or repeats of the same position and move across a
player's games read as preparation. Prove it on real games.
 (Opus, xhigh, alone; `fairplay` with `engine`; FULL lane) — QUEUED after the simplify job

Fable's point 10 (`git show origin/review/fable-duel-look:review.md`): the biggest gain left, for both speed and fairness, is to set the
bars on real people instead of a weakened engine. The Lichess open database (database.lichess.org, CC0) has rated games with clocks;
accounts closed for fair play are marked in Lichess's public account data. Run a few thousand games per rating band, from months after
Maia-3's training data, through the same judge, pricing and `duelLevel`; engine users from fair-play-closed accounts. Report the real
false-review and catch rates, real improvers, and test clock use and second-choice play on real data. Then re-set the bars and, if the
data supports it, replace the separate paths with one running sum per move (Fable 10). Also refit the server bars on real 2400+ games
(#1126 S2). Network: database.lichess.org and lichess.org's API must be reachable; if the proxy refuses them, stop and report the host
(the director asks Eric). Check Lichess's terms and the API's rate limits first; never more than they allow.

**Added Dec 2, from Fable's exploratory look (`git show origin/review/fable-duel-ideas:ideas.md`, its probes on that branch). Do these as
part of the real-data step, each measured on real labeled games before anything ships:**
1. **Time against quality, each player their own control** (Fable's best: on 176k real Lichess blitz games with Lichess's later fair-play
   marks, timing alone separated marked accounts as well as accuracy, independently of it). Read a whole month, split by time control,
   fit one small score on timing plus accuracy; watch-level evidence only, never a review alone (bad connections, slow phones).
2. **The level a player's own mistakes read at** vs their rating (separates every sim part-timer from Maia people, fails on the
   held-out ones): run Fable's deciding test on ~200 real players (~2 h on the residents' host). Needs the existing anchoring.
3. **Rank shape** (good-but-not-best share vs mistakes): a small extra bar that closes the "engine's 2nd or 3rd choice" evasion (sim 91%).
4. **Eric's idea (Dec 1), test it beside these:** past the opening, count per game the "hard finds" (strong moves players at that level
   almost never find) and compare a player's steady rate over many games with the real baseline at their rating.
5. Lichess's marks (CC0 games, public account flags) are the labeled set for refitting the bars on real cheaters and real honest players.
Exam games (steering watched players into sharp positions with residents) is a design call for Eric later; don't build it.

**Eric, Dec 2:** "Build whatever you think. It all sounds good and has value. The timing one and the 2nd/3rd engine cheater seem big." So: build all of 1-5 (each proven on real labeled games before it ships), timing and the 2nd/3rd-choice check first.

**How to run it (Dec 2, director; Eric is spending a weekly reset on a 48-hour push, so jobs run in parallel):** branch
`claude/anticheat-real-games` from `origin/claude/duel-detection-theory` (the newest detection code: #1127 + theory, both still open;
merge them in again as they move). Phase 1, now: the data pipeline (a Lichess month by time control with clocks and evals where present,
account marks via the public API within its rate limits, cached and not committed; a held-out split) and offline measurement scripts in
`packages/sim`, producing `reports/anticheat-real.md`: real honest and marked players through today's `duelLevel`, then the timing score,
the 2nd/3rd-choice check, the mistake level and Eric's hard-finds count, each with its separation and false-flag rate on real players.
Phase 2: wire the ones that pass into core with bars set on the real data, and state the definition of done BEFORE looking at the final
numbers (proposal: <= 5 per 1,000 real honest players reviewed over 30 games; >= 90% of marked accounts that were active in the month
caught within 10 games; say if the data says otherwise). Push at each real step; PR body to `notes/pr-body.md`.
