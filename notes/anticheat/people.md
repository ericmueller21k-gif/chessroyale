# Real people's games for the case reader (`claude/case-people`)

Newest first. Counts only: never a name, a game link or which random number belongs to whom. Code: `packages/sim/scripts/anticheat-people/` (`find.ts` finds, `plan.ts` chooses, `score.ts` judges).

## Handoff, Jan 1, 17:00Z (nothing running)
1. **Done:** part 1, run 53063231357 (100 learn players). Files: artifacts `shard-0` to `shard-7`. **Download the run's `report` artifact by Jan 15, 03:07Z** (the `shard-` ones go on Jan 4, 01:35Z). Every reader but builder B has been told.
2. **Choose's main part is done and checked** (Jan 1, 09:55Z), in two runs. Read both, as 318 people have games in each: 53090161755 (`people-c1-0` to `-7`; its shards 8 to 31 crashed and hold nothing) and 53098661825 (`people-c1b-0` to `-23`).
   - **Download the `report` artifact of each by Jan 15** (the separate `shard-` ones go on Jan 4). Part 1's is there until Jan 15, 03:07Z too.
   - All 16,380 planned sides, once each, 546 people: 16,084 good, 296 that couldn't be read (1.8%). 385 people have all 30 games, the fewest is 21. 592 good sides have no counted move.
   - About 20 runner-hours, against 24 planned.
   - **300 of choose's 546 are used for 1 v 1** (Jan 1, 11:00Z): the 1 v 1 helper read them once for version 1's second reading, and it passed (none of the 300 pooled, by their report). They count as seen for any later 1 v 1 number; who they are: `results/for-1v1/used-300.txt`. An unencrypted copy of all 546 would end their use as unseen people. **Jan 1, 15:30Z: the director gave the other 246 to the way-out rule's one read (claude/way-out, WAY-OUT-PASS.md); they count as used for 1 v 1 from then on, so nobody in choose is unseen for a later 1 v 1 rule.**
   - **The 246's files are ready** (Jan 1, 17:00Z), sealed to the 1 v 1 helper's key: d213435ec on `claude/case-people-plans`, `results/for-1v1/second-246/` (people, `prices/`, `asked/`), run 53160307406. 2,952 sides priced, 2,529 with both engines' choices (the other 423 are past Maia's range), none failed. The rehearsal on 60 of the 300: `rehearsal-60/`, run 53160288119, 720 sides. Script: `anticheat-people/fill-ask.ts`, on the plans branch only. About 15 runner-hours.
   - The 300 took the rare kinds first, so the 246 have 2 improvers, 12 new and 33 strong players, and no prepared or titled ones.
   - **Part 1 and choose are also kept on GitHub for good**, encrypted to each reader: `claude/case-people-plans` (30af8f0fe), `packages/sim/data/anticheat-real-batch/results/`. Its README says how to open them with your key.
   - **Cause:** each kept game held on to the 35 MB of text its player's name was cut from, and choose keeps five times as many games per process as part 1. Fixed in the reader (9a4626a26), with a test. Shard 20's reading went from over 4 GB (crash) to 12 MB held; a whole process peaks at 1.4 GB.
   - Each side is written as soon as it's scored. A runner that is shut down still loses its own files, since GitHub uploads them at the end.
3. **Nothing more starts until version 1 is stamped** (the director, Jan 1, 09:52Z). Then, in order (same script: plan, runners, readers): `k1 8 kept`, `c2 4 mixed`, `l2 8 learn`, `l3 8 learn`, `l4 4 mixed`. The director gives the go for each.
4. **`k1` is the 50 v 50 test's people.** Start it only once the crowd helper says their key still exists or sends a new one.
5. **The exam:** the director alone, with their own key. Plans `people-plan-e1` to `e3` (first exam) and `f1` to `f3` (last, 1,000 people), `-to1.sealed` on that branch. Open one, save it gzipped as `people-e1.json.gz` in the same folder, commit and push, then `people-go.sh e1 8 director`.
6. **Keys:** mine is in the gitignored cache on my box, `packages/sim/data/anticheat-real/2026-06/people/key.pem`. The director holds a sealed backup. Helper 3 has a new key (7636b895ef66); builder B's is lost.
7. **The draw without names, the marked numbers, the used tags and part 1 opened are on GitHub** (Eric said yes, Jan 1). Where, and how to use them: `notes/patches/case-people/README.md`. Only on my box: usernames and my key.
8. **Code:** `claude/case-people`, pushed and ready for its PR. Body: `notes/pr-body-case-people.md`. CI hasn't run on it. Full lane, needs its independent review.
9. **Still to do after choose:** run the ideas helper's and helper A's honest counts on all of learn, and send them only the totals.
10. **When all parts are in:** move the `draw/` and `results/` folders off `claude/case-people-plans`, then delete that branch.

## Jan 1, 02:20Z: part 1 is in, and the clock error is fixed
- **Part 1:** 100 learn players x 30 games. 3,000 sides, 2,952 good, 48 (1.6%) with moves that couldn't be read. 72 players have all 30 games.
- **Cost, all 32 processes:** 16.9 s a side on average (the first runner alone was 21.3). What's left is about 150 runner-hours with the last exam cut to 1,000 people (the director's yes, 01:41Z): choose 24, learn 33, the 50 v 50 test 9, first exam 42, last exam 35, and about 7 to start runners and download. This replaces the 250 below.
- **A clock error, fixed (found by J4):** in a tournament a player can give up the whole increment for half the clock. Our think times still added it, so a move made at once looked like a wait. Seen as a first clock at half the base; no other first clock is near that. `clocksOf` in `anticheat-real/common.ts` now does this for judge, scale, slow, timing, anchored and the people's `score.ts`. `choice.ts`, on other lanes' branches, still has it.
- **Known limit of part 1:** 5 of its 2,952 good sides, from 2 players, have the increment added. Every later part is right.

## Jan 1, 01:42Z: the real cost, and the 50 v 50 test's people
- **Cost on GitHub, from part 1's first runner (368 sides, 39 minutes):** 21.3 s a side per process, about 5.3 runner-seconds a side, plus about 5 minutes a runner to start and download.
- **Runner-hours left at that speed:** choose about 32, the rest of learn about 43, the 50 v 50 test's people about 12 (an estimate: other settings), first exam about 54, last exam (about 2,450 people) about 112. About 250 in all, or 32 hours on 8 runners without the waiting. The 60 and 90 game parts are extra.
- **Sides that fail on reading the moves:** 5 of 550 so far, about 1% (1 in 182 in the first trial).
- **The 50 v 50 test has 247 people, not 250:** 3 matched used lists that came in after the draw. None of the checker's 48 June people is among them.
- **How that test was frozen:** in two public commits. The test's script, pass marks included, is `notes/anticheat/data/crowd-held-sim.ts` in da5bace32 on `claude/director-notes` (sha256 55cb69617658286d460671e4dfa025f9c217a268fa698ff2cd48a59b042d8b87, the fingerprint given before the file was public). The live code it reads, `room-record.ts` and `FAIRPLAY.room`, is e67d0006f0863e6dd39f84837ad9cf8127984127 on `claude/anticheat-crowd`. The extra reading has the same mark as the others (at most 2 people), but its chances and its bar are the crowd helper's guess, not fitted. The checker's June fit is 6786bd75a7a21921cefd2591fcb3c916f8388f5e on the same branch, which changes nothing else. Seeds: 21 to 24, as the frozen script says (the director, 01:56Z; a message had said 1 to 3). Its people are scored after choose.

## Jan 1, 01:07Z: part 1 is on GitHub's runners
- **Drawn:** 113,182 players kept from the month, 46,388 of them with 30 or more games. 5,982 drawn and looked up on Lichess on Jan 1; the marked, closed and missing ones are out of the honest sets.
- **Honest people by set:** learn about 1,018, choose about 921, exam up to 3,646 (a few fewer as used players are taken out).
- **Choose is smaller for everyone else: 671 people.** 250 drawn at random are kept for one clean test of the 50 v 50 rule (the director's yes, Jan 1), sealed to the crowd helper's key alone and scored only once their frozen rule is pushed. The set `kept` in `plan.ts`: no other part or table includes them. 546 of the 671 come in the plain part, the other 125 in the mixed part.
- **Marked players** come in one mixed part per set, with 125 honest ones, so a plan on GitHub never says who is marked. Their numbers are saved in `notes/patches/case-people/` (Eric, Jan 1); only usernames stay out.
- **"Prepared" now means the top 1%** by how often they repeat an opening for 16 plies (7% or more of their games). At the top 5% it meant only 3% of games.
- **Part 1:** 100 learn players x 30 games, run 53063231357, sent 00:36Z. Its first runner started at 00:57Z. Measured here beforehand, with nothing else running: about 13 s a side per process (182 sides).
- **Order after it:** choose, the rest of learn, the kept 250, first exam, last exam, extra rows, 60 and 90 games.

### A fault in the shared Lichess reader (`anticheat-real/scan.ts`): a draw offer drops a move
- A move with a draw offer has two comments in a row (`{ Black offers draw } { [%clk ...] }`). The `MOVE` pattern allows one, so that move is skipped and the rest of the game no longer fits.
- Here it hit 1 side of 182. It comes out as `error: "moves"`, not scored wrongly. A draw offer on a game's last move only loses that move. Any lane using this reader loses the same games.
- Not changed now: the drawn games are checked against what the reader gave. **For the next fresh draw:** allow other comments before the clock's, `(?:\{ [^}]* \} )*?` in front of `\{ (?:\[%eval`, with a test.

## Dec 31, 23:30Z: set up, nothing judged at size yet
- **Source:** Lichess's open database, June 2026 (CC0): old enough that most of its marks have landed, and a month no earlier run read. The month's scan runs in the helper's box, no GitHub machines.
- **Who can be drawn:** players outside the eighth of names every earlier Lichess run drew from (May, July, August), and none on the ideas helper's list of used players. Kept: a sixteenth of all players by a hash, and everyone seen at 2400 or more. 30 or more games of 24+ plies in the month.
- **How they're picked:** the same number from each rating band (under 1000, 1000, 1200, 1500, 1800, 2100, 2400 and up) and each clock (1+1, 2+1, blitz, rapid), in an order drawn with a secret. `weight` says how many of the month's players each stands for, so a rate can be read as the real crowd's or band by band.
- **Honest rows** topped up and marked `extra` (weight 0): new accounts (Lichess's creation date), improvers (a climb past the anchor's growth in 50 games, read from the climb on), prepared (the top 5% by how often they repeat an opening of theirs for 16 plies), 2400 and up.
- **Sizes planned:** learn 800 x 30 games; choose 700 x 30 and 50 on to 90; first exam 1,000 x 30; last exam 2,000 x 30; some exam players on to 60 and 90 games, the first to be cut.
- **The exam's players** are sealed to the exam helper's key and the director's only. No titled player is among them (the May run took from every titled one), so its strongest row is untitled 2400+.
- **Some of them cheated:** marked, closed and missing accounts leave the honest sets, with the lookup date kept. An unmarked player isn't proven honest: a rate of a few per 1,000 on them is partly real cheats, so look at who is flagged before calling a flag a mistake. Marked players sit in learn and choose with `mark: "marked"`.
- **Per move:** the judge's top 8 and the played move scored (250,000 nodes), Maia's 20 likeliest at three levels (the game's, 400 below, 400 above), time and clock. One player in three also gets a second engine's top 3 (full network, 60,000 nodes) with the judge's scores, to plant engine users on; those are the ones read on to 60 and 90 games, so they're more active than the rest.
- **Cost:** 21.3 s a side per process with everything on (30 sides, 4 processes on 4 cores), about 5.3 runner-seconds; about 4.3 expected with the second engine on a third. About 31 of a side's moves looked at, 17 judged, 12 that count.
- **Gone for good:** the Dec 3 run's 261,955 judged sides. Their private key went with that box and the artifacts have expired.

## Traps
- A script whose file name ends like another's (`scan.ts`, `judge.ts`) sets off that one's command line when it imports it: give it its own name.
- A short string cut from a decompressed 35 MB block keeps the whole block in memory: copy it before keeping it.
- GitHub's runners moved to Ubuntu 26.04, whose `stockfish` package is 17, not 16 (Jan 1). Fetch an engine by exact version and check its checksum, and try one runner before a whole batch.
- Count runners by name when checking a run: the plan step is a job too.
