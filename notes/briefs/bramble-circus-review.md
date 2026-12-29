# Quick review: Bramble's circus look (boss lane, one pass, about 30 minutes, read-only)

Read `notes/rules-common.md` if it exists, then CLAUDE.md's "Boss lane". Branch `claude/bramble-circus`, commit 68d23f17c8bcab165985bd53734de1db0245b14e,
against main 2e9ba4b7. His author is still fixing one thing (the town's "Challenge Bramble?" card touches his pom-pom): don't report that.
Brief he was built from: `notes/briefs/bramble-circus-finish.md`. Eric's hard rule: "don't want him getting cut off ever anywhere".

You change nothing on the branch, push nothing, open nothing, comment nowhere. Don't wait on CI. Findings come to the director's session by message
(session_01JuCWRvS8s1R844zXALBNfq), most serious first, each with file:line, what a player sees, and how you proved it. Say what you didn't check.

Look at these, in this order:
1. `packages/app/src/components/BossEffect.tsx`, `sliceEachFrame` and `sliced`: it changed drawing ahead for EVERY boss. Can a job starve, never finish or
   finish too late for another boss's attack, king attack, or the champion's finisher (a job that never calls its cancel; `sliced` left true when the
   loop stops; two jobs with one waiting for the other)? Run `npx playwright test --grep @perf --project phone` for three other bosses with heavy
   effects, on main and on the branch, one at a time on an idle machine.
2. The places the author did NOT check: the champion's finisher on his end page, win and loss (`/?scene=boss-win&boss=bramble&finisher`,
   `boss-loss`), phone and computer: is he whole, do he, your pawn and the champion stand apart, does he fall from the wheel as the third hit lands;
   the raid's lobby; one battle in German and one in Russian on a phone (title moved over his name: does the longer word still fit beside the gear?).
3. The phone's title moved over his name: only in his own battles; never in tower, raid or another boss's battle; the right place after a move count of
   three digits, and when he goes wild and back.
4. The hunt: he gets off the wheel, eats the piece and hops back on, from a corner of the comb and from the middle, on 360x640, 390x844 and 1536x730,
   recorded frame by frame: nothing cut, no jump between frames, the wheel and jar there while he's away and gone when he's back on.
5. Changed checks: is any old check weaker than before (boss-bar-same, bar-fit, battle-desktop, bramble.test)? Each must still fail for another boss.
