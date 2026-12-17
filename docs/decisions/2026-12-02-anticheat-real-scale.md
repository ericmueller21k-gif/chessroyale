# 1 v 1 fair play on real games at scale: what's measured, set before the numbers (Dec 2, 2026)

Eric, Dec 2: keep investing in AntiCheat, and use the 40 GitHub runners. Brief: `notes/briefs/anticheat-real-games-scale.md` on the
director's notes. The first real-games run (`reports/anticheat-real.md`) rested on 236 random clean players (95% range 0 to 16 per
1,000), 51 and 103 improvers, 108 new accounts and about 175 players within Maia's range, never read bullet, and read Maia's levels at
Lichess ratings. This run takes the same pipeline (the game's own judge, Maia's pricing and `duelLevel`) to 10 to 20 times the size.
This note is written and pushed before any of this run's numbers were read; it gets a short "what came of it" at the end.

**The sets** (Lichess's open database for May 2026 as before; a fixed eighth of all players by a hash of the name, and every titled
player; every set in a fixed random order by a hash of the name; labels from Lichess's public account data, 300 at a time, one request
every 45 seconds):
- **R, random clean players:** 850 a rating band (under 1200, 1200 to 1500, … 2400 and over, by the median rating of the games read) and
  400 titled players, 5,500 in all, each over their month's first 30 games in their main clock (2+1 and slower, as before), read from
  their rating alone (a new account's deviation narrowing game by game). Bands are sampled equally so each has its own range; the overall
  rate is also given reweighted to the month's players with 30+ games.
- **N, new accounts:** 1,000 clean accounts made in May 2026, their first 30 games.
- **I, improvers:** 1,100 clean players with 80+ games who climbed past the anchor's 150 within 50 games in their games 51 to 80, those
  games read as the game reads them, anchored by their rating 50 games before, and every anchored game priced twice: at the anchored level
  (the watch's) and at the top of their rating (the review's since #1157). Both rule sets are read: main's, and #1157's if it has merged
  by then (until it does, #1157's code is read beside main's).
- **B, HunChess's 1+1 bullet:** 600 clean players with 30+ games of Lichess's 60+1, their first 30 of them, read as bullet.
- **M, marked players:** every labeled player Lichess marked (marked and gone, marked and still seen) with 10+ games in their main clock,
  their first 12; and in 1+1 the same.

**Reported, at today's bars** (main's: one game 8, two in a row 11, the run's review 14 and watch 10, the 2nd/3rd check's watch 6 and
review 20; past Maia's range its own bars): false reviews and watches per 1,000 with Wilson's 95% range, by set, speed, rating band, and
within or past Maia's range; each check's clean highest against its bar; the tail fit redone (an exponential past the 90th percentile, as
before) for one game, two in a row and the run, with the fit half's tail checked against the held-out half's counts; the 2nd/3rd check's
real highest; bullet's own numbers; the marked players' catch; engine users planted on the held-out random players.

**When a bar changes in this PR** (otherwise it is proposed, with the numbers, for the director and Eric):
1. **Up**, if the random clean players' review rate at today's bars has a 95% range whose low end is above the definition of done's 5 per
   1,000, or the fitted rate over 30 games is above 5 per 1,000.
2. **Down**, only if all three hold: no random clean player within the range reaches the lowered bar; the fit half's fitted rate over 30
   games at the lowered bars is at most 1 per 1,000 and the held-out half's counts past it fall within the fit's Poisson 95% range; and
   the planted engine users' catch within 10 games rises by 5 points or more for some kind.
3. **A bullet bar**, only if 1+1 clean players' review rate has a 95% range whose low end is above 5 per 1,000.
4. **Timing's bullet numbers** (reviewer facts, never a flag; the setting uses blitz's for want of bullet data) are replaced by the 1+1
   fit half's own if 300 or more of them have the parts.

The catch target stays as the first run set it: no bar is lowered to reach a catch rate.

**Privacy, stricter than the #1155 rules.** Nothing committed or uploaded holds a name, a game id, a time or a label. The runs go from a
throwaway branch (`claude/anticheat-scale-batch`), never this PR's. Every runner seals what it uploads under this run's key, whose
private half stays in the cache on the box that started the runs. The judging plan names a side only by where its game is in the month's
public file (the range and its place among the range's kept games, with a 16-bit check of its moves), the side, the level and an anchored
side's top: unlike the first run's shard file, it holds no moves. The cache is never committed.

## What came of it (Dec 3)

The numbers are in `reports/anticheat-real.md`, "At scale". #1157 and the slow total (#1190) merged before the final read, so "today's
bars" are main's with both. Every planned side was judged (261,955), and every set was read whole.

1. **Up:** no. 3 of 5,125 random clean players were reviewed over 30 games (0.6 per 1,000, 95% range 0.2 to 1.7), and the fitted rate
   within Maia's range is 0.48 per 1,000 (0.91 with every path fitted past the 99th percentile, where the run's tail is heavier).
2. **Down:** no joint step passes. Two random clean players with a game within the range already reach today's bars, so read word for
   word the first condition fails every lowering; it was written when none of about 175 had been reviewed, so it means that no clean
   player is newly reviewed, and it's read that way. The tables' step down (one game 7, two in a row 10 and the run 12 together) fails
   the first two conditions: three more random clean players reach it, and the fit half's rate there is 1.34 per 1,000. The next step
   (6, 9 and 10) fails the first two as well.
3. **A bullet bar:** no. None of 600 clean 1+1 players was reviewed (0 to 6.4 per 1,000).
4. **Timing's bullet numbers:** closed unread, so `timing.clean.bullet` stays blitz's. The 1+1 fit half holds 301 players, but a part
   is empty below its least number of moves, scored moves, recaptures or slow moves, and the rule needs 300 with all seven. That count
   was never made. The run's private key was on the scale helper's box, which is gone, so it can't be made from this run. #1198 (closed)
   first set 1+1's fitted numbers on the 301 (its review's M2) and went back to blitz's, and main never used them. Bullet, 1+1 and 2+1
   alike, keeps blitz's numbers until a new run measures 1+1 under rules written before its numbers. `tables` prints the count and each
   part's for that run.

**A call made here, after the numbers were read:** rule 2 didn't name which lowered bars it tests. The steps the first run's report
tabled lower all three bars together, so those are the steps it tests. A bar lowered alone was picked after the numbers were seen, and
among several such picks one can pass by chance, so those went to the director and Eric as proposals, with their catch. That call is
what kept a bar from moving here. On the reading the rule was written for, one game alone at 7 fails the first two conditions and two
in a row alone at 10 the third (no planted kind gains more than a point), but **the run alone at 12 meets all three**: it reviews no new
clean player or new account, the fit half's rate is 0.50 with every held-out count inside its range, and the catch within 10 games rises
8, 6 and 7 points. The reasons to keep it out anyway:
- honest improvers reviewed go from 5.5 to 9.1 per 1,000, and rapid improvers from 11 to 20, against the limit of 5;
- the run's tail is heavier than the 90th-percentile fit rule 2 reads (at a run of 10 the held-out half had 7, against a range of 0
  to 4);
- with every path fitted past the 99th percentile the clean rate goes from 0.91 to 1.41 per 1,000.

No bar changed in this PR, which is the safer side for honest players. The director and Eric should weigh the run at 12 (the report's
proposal 3) knowing that the rule set beforehand, read as meant, says yes.

**What stays unread for good.** Nothing the runners sealed can be read again, because the run's private key and its cache went with the
scale helper's box. These were never read and now can't be: rule 4's count, and each timing part's own count (in 1+1, and in blitz and
rapid for the report's proposal 5); how the 380 random clean 2+1 players read under 1+1's numbers; the 1+1 held-out half's timing scores
alone; which of 85,012 and the bands' counts was miscopied; and whether `tables` gives the report's 0.76 and 0.91 from this run's data
(they agree with the run table by hand). The report labels 1+1's fitted numbers as this run's alone, never to be applied.

**Privacy at the review (Dec 3, the review's M3).** Anyone can redo this run's sample. The eighth is a plain hash of the name with no
salt (`common.ts`), each set's order is another hash of the name, and Lichess's May 2026 file and its account API are public. An exact
climb, rating or game number for a clean player our check reviews or watches could therefore let anyone find that player in minutes,
with no engine, and read that our check would review someone Lichess hasn't marked. So the report, the area page and these notes describe
those players only by kind (their speed, a rating band 300 wide, or "a new account who climbed several hundred"), and the improvers'
highest rise only as over 1,000. No one can read the exact figures from the run now: they were only in its cache, on the scale helper's
box, which is gone. No salt is added in code here: the runs are done, and the wording is what keeps the players out of reach. The first
wording held some of those figures. It was squashed out before merging, so it never reached main, but it still sits on #1198's closed
PR and on branches being deleted. GitHub keeps a closed PR's commits, so they stay reachable from #1198 until the repository goes
private at version 1 (Eric, Dec 3: no purge asked; the repository has no forks).

The proposals are in the report. First among them: honest improvers miss the definition of done (5.5 per 1,000 reviewed, rapid ones 11)
on main's rules from #1157 and #1190, and #1190's "real clean players paid nothing in 320" doesn't hold at this scale (the slow total adds
1 of 1,100 improvers reviewed). Then: keep the bars; the run at 12, not recommended; timing's blitz and rapid numbers from this run; a
wider read past Maia's range; an active player's year.
