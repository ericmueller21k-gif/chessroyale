# Paused helpers (Jan 1, 2027, 02:57Z: Eric, "pause all but 2")

**First line of every message that brings a helper back:** "Read the top of `notes/briefs/rules-common.md` on claude/director-notes: treat the repo as private (Eric, Jan 1)."

Two at a time from here on, what ships soonest first. Bring one back with a message (unarchive first if archived). **The two that go on:** the tutorial's bars (session_01JuCWRs4DfTaxvaV98xhfij) and the climb (session_01JuCWRtHYNna31GhPyPDvU3), both asked for by Eric tonight.
**Keys that live only on a helper's machine:** J4's (two sealed batch runs), the Cup helper's (pick 3; GitHub drops its files Jan 4 from 01:35Z), case reader A's and the people helper's. Each sends the director a copy sealed to the exam's public key before 02:45Z.


## THE JOIN (Jan 1, 04:50Z): the four reviewed anti-cheat pieces land as ONE PR
claude/anticheat-full-file by J1 (session_01JuCWRs3axvKCT5PbJUkcMH): main + quick moves e4ee58044 + 50 v 50 abaa8a831 + the 1 v 1 fixes (#2010's branch after its join). Then a reviewer reads notes/patches/full-file/JOIN.md's places, full-e2e, merge. Why: they all touch fairplay-duel.ts, and one after another each would need a join and a full run. Judges, the Cup, after-caught and step 2 follow.

## Crowd: session_01JuCWRsxLEWTcmfGWm5e5nJ
1. Branch claude/anticheat-crowd at abaa8a831, everything live pushed. The PR waits for the full file and the reviewer. Before it opens, the simulation files come out in a last commit.
2. Uncommitted here on purpose: crowd-held-sim.ts, the same file as your da5bace32.
3. SEALED RUN, when the 247 are scored: `picks <file> real <seed>` with TODAY=1 PLANTED=1, seeds 21 to 24, TILT = each of the two room files, then `frozen` for each room. Marks in both rooms: watch at most 24 people and at most half of today's rule; look at most 2; sound at most 2.
4. THE WAY OUT on the same file: `real` mode, SEED 21 to 24, BOOT=0, both rooms. Out within 30 matches: `jclear` at -2.5 or below with 40+ picks, or both `jlate` and `jtail` at -4.5 or below with 80+. Marks: at least 65% of real people, at most 5% with the best move on half the moves (`mixed`, 0.5). My small reader for it exists only here; this line is enough to write it again.
5. The 247 are scored only after the crowd helper is back and confirms its key or sends a new one. Nothing is sealed to its key yet.
6. LOBBY SIZE, for your before-launch job: a saved 50 v 50 of 100 real people at 60 picks each is 1,929 KB on main and 1,783 KB on my branch, against the 2,048 KB one stored value may be. At the full 160 turns (80 picks each) it would be about 2,570 and 2,380 KB, both over.
7. How I got that: made-up rounds with 15 different moves answered, run through crowdPicks, every pick kept as the lobby stores it, sized with node:v8 serialize. The 160-turn figures are in proportion, not run. Never seen in a real lobby.
8. Next, in order: the reviewer's findings if any; the sealed run; the way out as its own small change, merged only if line 4 holds; then the sound reading, only if line 3 holds and after its own review.
9. Not done: raids were never simulated, and no e2e or real lobby has run on this branch's changes.

## Not engines: session_01JuCWRs42FjvAVhBM1dZM31
1. **Order, each one commit on the one before:** #2003's 0ece96ebc; opponents who stayed 3834e072d; pairs f56b50343; shared device 317091828. All of them still merge into today's main (ec2607d7d) with no conflict.
2. **Opponents who stayed:** I wrote down your point, so the commit changed from 5da8f1634. Only the decision note differs from the patch you hold. Its "Calls made" now starts with: "Someone who leaves after a player was cut still counts for that player, and doesn't for anyone who was still in. The places say which: a leaver takes the last place open, so one who left later finished ahead."
3. **Pairs, tests on f56b50343:** server 4,119, core and anticheat 874, app 5,650 passed (4 app tests skipped), typecheck clean. No e2e yet. The code is the same as the patch you hold.
4. **Shared device, on its new base:** the conflict was two new tests in one place, and I kept both. Its rank tests and the typecheck pass. The full tests ran only on its earlier base.
5. **When #2003 merges:** I bring the branch up to main, apply "opponents who stayed", run all the tests again, push once, and send you the sha for its reviewer. The pairs come after that merges, then shared device.
6. **If this container is lost:** your three patches rebuild everything, apart from the lines in 2 and that test conflict.

## B, quick moves: session_01JuCWRskuu3ciAzxikPrFUv
Done at 5f4e37687, nothing running. Waits for its reviewer (session_01JuCWRvGLkwCWrhHQY4Wwmi), then for the full file to be in main: merge main once, suites, push, PR (notes/pr-body-quick-prices.md, full-e2e). Then the residents' program on the host.

## Weekly Cup: session_01JuCWRvVwKi8PHCK3Q5ZajN
Approved at 0ef11a7e3. When #2006 and #2004 are in main: merge main once, suites, push, then the PR (notes/pr-body-anticheat-modes.md, full-e2e).

## J7 Squads: session_01JuCWRvtTuRd7fBUxBhuFAt
1. Branch claude/anticheat-squads at 14c20f029. Page: notes/anticheat/squads.md. PR body: notes/pr-body-anticheat-squads.md. No PR opened.
2. Tests on that code: typecheck clean; anticheat and core 875 pass; server and app 9,760 pass, 4 skipped. No check changed, 8 new.
3. Correction to my 01:26Z message: its large gains for the tally were simulated. On 52 unseen real people over 3 matches, it finds about as many engine users as today's match scores (30% of picks: 27% against 21%, too few people to call a difference). Past 3 matches it isn't measured on real people.
4. What it does gain: honest people with 4 prepared moves in every game are flagged 15% of the time, against 71% by the match scores.
5. Maia's prices, with the same guard, find more: 42% on 30% of picks, 62% on 40% (the tally 46%). On these few people they also flag more prepared players, 37%. They need two small counts stored a pick, a rating, and our host to price Squads picks.
6. To store: 18 small counts in each Squads match's summary, since unflagged picks are deleted after 3 days. The patch is notes/tools/squads-wiring.patch, tried on claude/anticheat-full-file: 233 tests pass there.
7. I have your go for the flat-position change. #2007 wasn't in main at 02:24Z, so it isn't started. I'll limit it to the crowd modes, show 50 v 50 beside Squads, and tell you first if it would touch what the crowd helper's sealed test reads.
8. What it costs, same real people: the live score puts 32% of matches with the engine on 50% of picks at watch today, 24% without flat positions; on 30%, 15% and 7%; on every pick, 95% and 93%.
9. The reviews lane has the finding too. I told them you decide who builds it; your answer came after, so they may need to hear that it's me.

## J5 many engines: session_01JuCWRtrSYhBVZgYpChUd9Z
Branch claude/anticheat-many-engines at 225675df4 (merged with the ideas lane; sim only). Left: read run 53066926609 when its 8 runners finish, with both versions (a few minutes; the page says how). Idea for the duel or ideas lane: a second, more error-prone picture of an engine user, at an equal honest rate, since older engines make 13 to 21% mistakes by our judge's count. For lanes that plant moves with read.ts: a move outside our judge's best 8 was silently replaced by the person's own; fixed there for `ENGINES=1` only. Which engine is which letter: in the director's messages only.

## J2 adding up: session_01JuCWRsfGp4bcEAHKCLCw5s
Done (notes/anticheat/sum.md). Waits only for the duel helper's July rerun. Case reader B's next reader needs the baseline: the refit from the 5th judged move on.

## O3 opening check: session_01JuCWRtc7qDU2HwmiyXSkFC
Done at 26dbb5434 (claude/opening-check-play, on top of claude/opt-in-checks). When #2005 is in main: merge origin/main once, push, PR (notes/pr-body-opening-check.md, title "The openings: a third extra check to try on the bench"). Eric's three choices: who gets it, the name first or after, what it's called (https://claude.ai/artifact/Pd9TTTq2h4JJzkRTL2Cka1).

## J3 hard finds: session_01JuCWRtJyDEdDYKvyKjH71c
Finished (claude/anticheat-hard-finds 6ebb280b9, scripts, one test and a note; body notes/pr-body-anticheat-hard-finds.md). Left: merge main once, light PR, when the test machines are free.

## B, quick moves (newer): PR from e4ee58044 on claude/anticheat-beyond-moves, after the full file is in main and merged into it.

## Exam: session_01JuCWRsb82UXtJx5iJxaQgE
Part 1 works with `make` (claude/case-exam ed29259f). The full handoff is in the director's messages only. Still to do: the crowd part, the decision note, area lines, PR body, review; claude/case-people merges first.

## J8 the checker: session_01JuCWRrKSvs6jwVUJQZR6SA
Done (notes/anticheat/checked.md, review/anticheat-numbers d459dca48). Next: new accounts are read too high (rating plus 2 deviations) and nobody has tested them; then J5's big run.

## Control Room 2, player tools: session_01JuCWRvnfejwFLtatpKUX5z
Done at 63e75cabe. When #2004 is in: merge main, suites, push, PR.

## A, the actor: session_01JuCWRtvUtPAo7R7XRwxhrQ
Done at claude/anticheat-actor 6c845fc07; page notes/anticheat/actor.md, command for its runner batch in the same message as its handoff (not to be started). Next: bars from the people helper's learn set, the 3 people past the 1 in 1,000 bar, then 25 games. About 1,310 judged games are only on its machine (2 h to make again).

## People: session_01JuCWRshoMrTsGtJPryYBTB
**Choose is on hold; I start it once Eric's two tutorial updates are through:**
`git fetch origin claude/case-people-plans; git worktree add --detach /tmp/people-go FETCH_HEAD; cd /tmp/people-go && bash packages/sim/data/anticheat-real-batch/people-go.sh c1 8 learn` (should print "c1 on 8 runners at 11197e78335038953002ceaf282480b34c4f6bd6", then the run id; DRY=1 tries it). 546 people, 2.5 to 3.5 h. Then send the run id to People, reader A, Modes and the exam helper. Never `k1 8 kept` before the crowd helper confirms its key.

## Judges: session_01JuCWRtWVkafY8ikhuYHd1q
Complete at claude/anticheat-judges 8e33f47c52bfa3d14ca39823f5e5854602a20d9b (13,454 tests pass; typecheck clean; no e2e). Next: its reviewer (session_01JuCWRuN23Er7GRf3rRc2ox) reads the fixes and, for the first time, the host's own run before a strike (adds a D1 column); then the PR, full-e2e (notes/pr-body-judges.md, now right). Later: the rest of the native run (901 to 904), three small follow-ups, and the 1 v 1 re-score as its own PR with its own review after this one merges (the director holds the patch; notifications 96b15eba and 1ae8151d; owed: a test for two posts at the same instant, one that points and rank never wait). The engine host needs 2 vCPU before 1,000 daily players.

## Case reader A: session_01JuCWRtzK5BdM6e4Jjv9TRF
Pushed at claude/case-reader 03e0816c4; 18 tests pass. First comparison is in notes/anticheat/case-reader-a.md. Next: make preparation cost less; keep the extra stories only if they pay on choose; fit.ts split by `base`; choose.ts for trust and the bar. No fit before choose lands. Its made files can be made again until Jan 4, 01:30Z.

## J1, the full file: session_01JuCWRs3axvKCT5PbJUkcMH
Done at claude/anticheat-full-file f181a54d055fede487f43b982fd5c0f7fbd8484a (reviewed: SHIP; suites green; no e2e). **Once #2007 is in main:** merge main (one import line clashes in fairplay-duel-detection.test.ts: main's line, ours for fairplay-file.ts under it), suites, push, PR (notes/pr-body-anticheat-full-file.md, full-e2e). **Then the follow-up:** the three patches in notes/patches in order (full-file-readers, full-file-from-move-15, full-file-newest-25; tree 86b7659f3, suites green), its own independent review, its own PR (notes/pr-body-full-file-readers.md). Later Readers: B's duelQuick, then the crowd's room record.

## Season: session_01JuCWRsFwNFMciyJD3tqYvu
Done for tonight (claude/anticheat-season 0fca55237, 13,505 tests pass; body notes/pr-body-anticheat-season.md; merge main first). **Still to run: 96 seasons on 8 runners (1 to 1.5 h) for Eric's way-out question (3, 4, 6 or 8 games):** the dispatch line is in notes/anticheat/season-handoff.md. So far, simulated and one seed: everything together puts out 23 of 24 every-move users (today 16) and 18 of 36 part-time ones (today 9) with honest people ever in review at 0.1% (today 14%); runs of 2 to 8 moves are still missed. The 1 v 1 deep check's host is short too: about 2,600 sides a day wait and one processor reads 588, at 2,000 players. "Two highest matches first" is dropped.

## J4 honest edge: session_01JuCWRv5wgirpdAav8PKbJo
Paused at claude/anticheat-honest-edge bb17869772c4; page notes/anticheat/honest-edge.md (handoff at its top). Batch runs 53066477983 (210 people) and 53067521141 (42) may finish during the pause; its key is backed up sealed to the director. Keep its two plan files on the branch until both are read. 103 honest people of 12 hard kinds: today's check and both refits flag none. Nearest: people strong at one clock speed, read at another's rating.

## 1 v 1 (duel): session_01JuCWRroZbnvRLFgebHi6PR
**Ready for its independent reviewer: claude/anticheat-duel 1de83c5966c56ee261855ac0c8f5ddadc71ad0da** (main merged in, suites green, no e2e). Then the PR, full-e2e. Both ways out stay ("either"): of honest players in the pool, 65 of 72 are out within 40 games, 1 is still in after 40 (the new one alone: 41 of 64 and 15); engine users freed 1 of 39. PR body: notes/pr-body-anticheat-duel.md, title "HunChess AntiCheat: a prepared opening alone pools nobody, and a faster way out of the pool". J2's July read is done: adding up still doesn't beat the best single reading. Later: the lock's own PR (needs the deep check on real players), past games on first reaching watch, graph bands, spikes.
The climb tutorial's real runs: every move, pooled at game 4; about half, watch at 12 and pooled at 17 (the climb helper has them in full).

## Cost and speed: session_01JuCWRuLityjszPahDDxDSW
claude/anticheat-speed 853fa3d9a: don't open it as it is (one search is still in it). **Corrected 02:38Z: sharing answers can change a verdict today,** because the split of a position's searches depends on the move the player chose. So next: measure the saving when answers are shared only where the split is the same, and the honest verdicts with one fixed split for each position (taken only if it flags no more honest players than today). Full saving, if it holds: 1,000 players need 2,800 to 9,800 searches a day in place of 43,000 to 52,000. One search a position only if real strong players show no rise: in the sim, honest 2400 to 2700 players at review go from 17.6 to 21.8 per 1,000. That test (103 real people of 2250 to 2720) may still be running on its machine; if lost: `deep-real-games.ts`, `deep-one-search.ts`, `deep-one-search-real.ts`.

## Ideas, newest: July passed too. After the duel PR it builds the simpler version, logged only, on `duelLaterAgrees`; first July's honest and prepared rows again.

## Ideas: session_01JuCWRsQqeitAY9iJ8E9GAB
1. Read July (duel helper, `STORED=1 SEAT=flat`, once) and June at 12 games against the rule in the handoff above. If either fails, drop it. If both pass, build it logged only after the duel helper's PR, by the design already sent.
2. Before it ever counts for anything: price the 340 as if their rating deviation were 200. The checker found that reading somebody 400 too high raises the "which move" part (highest honest game 2.8 → 7.0 against a bar of 9; 38 people). New accounts are read that way, and nobody has tested them. Needs Maia only, no judging; about 52,000 positions at roughly 80 ms, so a good hour on one core.
3. Rerun both Readers from move 15 on all of the people helper's learn players (their lines, `SAMPLE=people`, then `finds.ts`), for the joint count.
4. The pattern of odd openings (number 4 of the opening section), once, on the same players.
5. Ask why the live check judges only about 4.7 moves a game from move 15: it limits every reading that starts there.
6. Helper A's rerun when my 45 players near 2200 have 25 games or more. 1,000 of 2,250 games are judged, and it runs on by itself. That cache has player names, so it can't go on GitHub: a container restart loses it, and `data.ts` with IDEAS_SET=2200 makes it again in about 4 hours.
(Director: step 5 goes ahead of step 4.)

## The rest, each waiting for something
- Contact form (session_01JuCWRsY8TEHRznCmRthSDn): #2006 open; its leftovers come as a patch.
- Fair reviews (session_01JuCWRvsuuFqCZXYjFaLYq8): #2007 open.
- Battle Tower (session_01JuCWRsxe5iSb3WMAf4tLhU), Boss Battle (session_01JuCWRw4sDP5AffUKfTMS5u): #2000, #1997 open; back only for a red.
- After caught (session_01JuCWRs95cnjMGpLHsu9cwE, claude/after-caught 5f9697570): still owes its review's fixes, then session_01JuCWRvbTTYnBE1Tn9JAEvq; merges only after the lock's rule is live.
- Control Room guard (session_01JuCWRtHTfzhpXsjDhN57St): #2004 open. Part 3 (session_01JuCWRsntTQSnRh2oWyC1zr): after #2002.
- Bench J6 (session_01JuCWRrKe63kQKLC1KL7T1G) and the extra checks D (session_01JuCWRsiHdbev4QCanXKR6n): after #2005.

## The order, two at a time, as one finishes (Eric: what ships soonest first)
1. The tutorial's bars; the climb.
2. O3 (the openings on the bench), as soon as #2005 is in.
3. J1 (the full file), as soon as #2007 is in. Then B and Crowd, which merge after it.
4. The 1 v 1's reviewer; the judges' reviewer; their PRs.
5. Control Room: player tools after #2004, part 3 after #2002.
6. Weekly Cup, after #2006 and #2004. Not engines, after #2003.
7. After caught's fixes, then the lock's own PR.
8. Choose (People), then reader A, the exam, the actor's bars; the 96 seasons; ideas' simpler version after the 1 v 1's PR; J7's flat positions.

## Done and archived
O1, O2 (the opening check's numbers), the Cup's reviewer, the full file's reviewer.
