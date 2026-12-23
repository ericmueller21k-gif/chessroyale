# Brief: two tests that failed on #1684's run, neither about #1684

Run 51205239600 on da922c976 (main 617550fe mixed in; its own change is only the Shop's price). Both tests are main's, so main can go red on them
any time. Find each cause and fix it there. Branch `claude/two-tests-dec23` from main. Read notes/briefs/rules-common.md first.

1. **`e2e/two-boards.spec.ts:431`, desktop, red on BOTH tries** (shard 5, job 158158178769, artifact e2e-report-shard-5 id 17609689867): line 470, after
   one board is won and the page is loaded again, the won board has 1 move where it had 2 ("the won board's moves, none played twice"). It passed on main at
   700c3cfd and 617550fe. Twice in a row says it isn't chance alone: treat it as a real bug until shown otherwise. Does the kept
   match lose the won board's last move (saved before the boss's answer, or the win ending the board before the save)? Does `moved` read a move that is
   later taken back? What would a player see or lose: the match's stats, XP, the board drawn one move back? If the app is wrong, fix the app.
2. **`e2e/town-tags.spec.ts:86`, desktop, flaky** (shard 9 or so, log job 158158178654, artifact e2e-report-shard-9 id 17612550423): line 147, the sidekick's
   tag is blue but only 0.5% of it is white (needs 3%). Was its text not drawn (a font or a cached tag picture not ready: a player would see an empty
   blue tag, so that's an app bug), covered by another tag or bubble, or read in between two frames?

For each: show it failing before (the trace first; then repeat it slowed or loaded), the cause in a sentence, the smallest fix, and passing after, at
least 20 times. Never a longer wait or a looser number in place of the cause. If one can't be made to fail, say so plainly and say what the evidence supports.

Lane: targeted; if the app changes, the area's page and a LESSONS line. Hand back: the full sha, `pr-body.md` (at most 40 lines) in your message or on a
stills branch, and which checks changed (old → new). Don't open the PR.
