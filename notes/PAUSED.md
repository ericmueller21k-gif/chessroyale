# Paused helpers (Jan 1, 2027, 02:57Z: Eric, "pause all but 2")

Two at a time from here on, what ships soonest first. Bring one back with a message (unarchive first if archived). The two that go on, and the order: filled in at 02:57Z.
**Keys that live only on a helper's machine:** J4's (two sealed batch runs), the Cup helper's (pick 3; GitHub drops its files Jan 4 from 01:35Z), case reader A's and the people helper's. Each sends the director a copy sealed to the exam's public key before 02:45Z.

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

## B, quick moves: session_01JuCWRskuu3ciAzxikPrFUv (now doing its review's eight fixes)
1. Branch and commit as above, pushed, nothing uncommitted. No PR opened.
2. Nothing of mine is running.
3. Next for the change: the review, then the PR, then updating the residents' program on the host, or nothing is logged.
4. J1 has the one line that adds the reading to the full file, with `trial: true`.
5. J6's bench records the times for copying by hand. Nobody has played it yet, so 3 seconds is still an assumption.
6. Then read our own honest players in the log before it counts for anything.
7. The page `beyond-moves.md` you placed is current, except that the pricing is now built and its cost measured: about 1 s a side.
8. The measurement caches are only in this container. Each script's top comment says how to rebuild them.
9. Dead: steering, and points lost in a hurry. Not now: the look at the top.
10. I'm free for the review's findings.

## Weekly Cup: session_01JuCWRvVwKi8PHCK3Q5ZajN
Approved at 0ef11a7e3. When #2006 and #2004 are in main: merge main once, suites, push, then the PR (notes/pr-body-anticheat-modes.md, full-e2e).

## Ideas: session_01JuCWRsQqeitAY9iJ8E9GAB
1. Read July (duel helper, `STORED=1 SEAT=flat`, once) and June at 12 games against the rule in the handoff above. If either fails, drop it. If both pass, build it logged only after the duel helper's PR, by the design already sent.
2. Before it ever counts for anything: price the 340 as if their rating deviation were 200. The checker found that reading somebody 400 too high raises the "which move" part (highest honest game 2.8 → 7.0 against a bar of 9; 38 people). New accounts are read that way, and nobody has tested them. Needs Maia only, no judging; about 52,000 positions at roughly 80 ms, so a good hour on one core.
3. Rerun both Readers from move 15 on all of the people helper's learn players (their lines, `SAMPLE=people`, then `finds.ts`), for the joint count.
4. The pattern of odd openings (number 4 of the opening section), once, on the same players.
5. Ask why the live check judges only about 4.7 moves a game from move 15: it limits every reading that starts there.
6. Helper A's rerun when my 45 players near 2200 have 25 games or more. 1,000 of 2,250 games are judged, and it runs on by itself. That cache has player names, so it can't go on GitHub: a container restart loses it, and `data.ts` with IDEAS_SET=2200 makes it again in about 4 hours.
(Director: step 5 goes ahead of step 4.)

## Done and archived
O1, O2 (the opening check's numbers), the Cup's reviewer, the full file's reviewer.
